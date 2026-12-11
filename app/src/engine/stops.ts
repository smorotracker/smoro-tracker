import { BREAK_STOP_MAX, BREAK_STOP_MIN } from './breaks';
import { centroid, distance, LatLon } from './geo';
import { RULES } from './rules';
import { MIN, minuteOfDay } from './time';
import { Ping, Place, RouteRow } from './types';

/** A run of pings in one spot. */
export type Visit = {
  lat: number;
  lon: number;
  arrive: number;
  lastInside: number;
  leave?: number; // undefined = still there
  leaveEstimated: boolean;
  place?: Place;
  pingCount: number;
};

const mins = (ms: number) => ms / MIN;

export function matchPlace(p: LatLon, places: Place[]): Place | undefined {
  let best: Place | undefined;
  let bestD = Infinity;
  for (const pl of places) {
    const d = distance(p, pl);
    if (d <= pl.radius + RULES.placeSlackM && d < bestD) {
      best = pl;
      bestD = d;
    }
  }
  return best;
}

type Cluster = { pings: Ping[]; anchor: LatLon; exitAt?: number; place?: Place };

/**
 * Group pings into visits.
 * Leaving-time rule: leave = last ping inside, or (first ping outside − drive time),
 * whichever is later. A geofence exit gives the exact time.
 */
export function buildVisits(pings: Ping[], places: Place[], isOngoingDay: boolean): Visit[] {
  const sorted = [...pings].sort((a, b) => a.t - b.t);
  const clusters: Cluster[] = [];
  let cur: Cluster | null = null;

  sorted.forEach((p, idx) => {
    if (p.kind === 'exit') {
      // A false exit (GPS jitter): the next reading is still in the same spot. Ignore it.
      const nextFix = sorted.slice(idx + 1).find((q) => q.kind !== 'exit');
      if (cur && nextFix && distance(cur.anchor, nextFix) <= RULES.stopRadiusM) return;
      if (cur && (cur.place?.id === p.region || p.region === 'here' || distance(cur.anchor, p) <= RULES.stopRadiusM * 2)) {
        cur.exitAt = p.t;
        cur = null;
      }
      return;
    }
    const regionPlace = p.kind === 'enter' ? places.find((pl) => pl.id === p.region) : undefined;
    if (cur && distance(cur.anchor, p) <= RULES.stopRadiusM) {
      cur.pings.push(p);
      if (regionPlace) cur.place = regionPlace;
    } else {
      cur = { pings: [p], anchor: { lat: p.lat, lon: p.lon }, place: regionPlace };
      clusters.push(cur);
    }
  });

  return clusters.map((c, i) => {
    const first = c.pings[0];
    const last = c.pings[c.pings.length - 1];
    const center = centroid(c.pings);
    const next = clusters[i + 1];
    let leave: number | undefined;
    let leaveEstimated = false;

    if (c.exitAt !== undefined) {
      leave = c.exitAt;
    } else if (next) {
      const out = next.pings[0];
      const driveMs = (distance(center, out) / ((RULES.driveKmh * 1000) / 3600)) * 1000;
      leave = Math.max(last.t, out.t - driveMs);
      leaveEstimated = mins(out.t - last.t) > RULES.estimateGapMins;
    } else if (!isOngoingDay) {
      leave = last.t;
      leaveEstimated = true;
    }

    return {
      lat: center.lat,
      lon: center.lon,
      arrive: first.t,
      lastInside: last.t,
      leave,
      leaveEstimated,
      place: c.place ?? matchPlace(center, places),
      pingCount: c.pings.length,
    };
  });
}

const dwellMins = (v: Visit, now: number) => mins((v.leave ?? now) - v.arrive);

function samePlace(a: Visit, b: Visit) {
  if (a.place || b.place) return a.place?.id === b.place?.id;
  return distance(a, b) <= RULES.stopRadiusM;
}

/** Real stops only (not driving past). Joins short visits to the same site. */
export function joinStops(visits: Visit[], now: number): Visit[] {
  const real = visits.filter((v) => dwellMins(v, now) >= RULES.minStopMins);
  const out: Visit[] = [];
  for (const v of real) {
    // Look back over small unnamed stops (e.g. a servo) within the join gap.
    let j = out.length - 1;
    let joined = false;
    while (j >= 0) {
      const prev = out[j];
      if (prev.leave === undefined || mins(v.arrive - prev.leave) > RULES.joinGapMins) break;
      if (samePlace(prev, v)) {
        out.splice(j, out.length - j, {
          ...prev,
          leave: v.leave,
          lastInside: v.lastInside,
          leaveEstimated: v.leaveEstimated,
          pingCount: prev.pingCount + v.pingCount,
        });
        joined = true;
        break;
      }
      if (prev.place) break; // never swallow a saved place
      j--;
    }
    if (!joined) out.push({ ...v });
  }
  return out;
}

export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

/** First letter, or two if it would clash with H (Home) or S (Shed). */
export function wholesalerPin(name: string) {
  const first = name.charAt(0).toUpperCase();
  return first === 'H' || first === 'S' ? name.slice(0, 2) : first;
}

export const stopId = (kind: string, arrive: number) => `${kind}-${minuteOfDay(arrive)}`;

/**
 * Turn stops into route rows.
 * Saved places keep their names. Stops of 30 min+ are jobs, numbered in time order.
 * Everything else between two main stops is one Transit row.
 * jobOverrides: row id -> hand-set job number (reserved: auto numbering skips it).
 */
export function buildRows(
  stops: Visit[],
  now: number,
  jobOverrides: Record<string, number> = {},
  breakWindow?: { from: number; to: number }, // set = spot possible breaks
): RouteRow[] {
  type Main = { v: Visit; row: RouteRow };
  // A possible break: 20–45 min, not a saved place, not back at a job site, with work before and after.
  const dw = stops.map((v) => dwellMins(v, now));
  const isWorkStop = (i: number) => (stops[i].place ? stops[i].place!.kind !== 'home' : dw[i] > BREAK_STOP_MAX);
  const breakAt = (i: number): 'in' | 'out' | null => {
    if (!breakWindow || stops[i].place || stops[i].leave === undefined) return null;
    if (dw[i] < BREAK_STOP_MIN || dw[i] > BREAK_STOP_MAX) return null;
    const before = stops.slice(0, i).some((_, j) => isWorkStop(j));
    const after = stops.slice(i + 1).some((_, j) => isWorkStop(i + 1 + j));
    if (!before || !after) return null;
    const sameSite = stops.some((o, j) => j !== i && !o.place && dw[j] >= RULES.jobMinMins && distance(o, stops[i]) <= RULES.sameJobSiteM);
    if (sameSite) return null;
    const m = minuteOfDay(stops[i].arrive);
    return m >= breakWindow.from && m <= breakWindow.to ? 'in' : 'out';
  };
  const mains: Main[] = [];
  const reserved = new Set(Object.values(jobOverrides));
  const jobSites: { site: LatLon; n: number }[] = [];
  let nextN = 1;

  for (const [i, v] of stops.entries()) {
    const dwell = dw[i];
    const base = {
      arrive: v.arrive,
      leave: v.leave,
      minutes: Math.round(dwell),
      leaveEstimated: v.leaveEstimated,
      lat: v.lat,
      lon: v.lon,
    };
    if (v.place) {
      const kind = v.place.kind;
      const pin = kind === 'home' ? 'H' : kind === 'shed' ? 'S' : wholesalerPin(v.place.name);
      mains.push({ v, row: { id: stopId(kind, v.arrive), kind, label: v.place.name, pin, ...base } });
      continue;
    }
    const brk = breakAt(i);
    if (brk) {
      mains.push({ v, row: { id: stopId('job', v.arrive), kind: 'break', label: 'Break', pin: 'B', breakWhen: brk, ...base } });
      continue;
    }
    if (dwell < RULES.jobMinMins) continue; // small stop: part of transit

    const id = stopId('job', v.arrive);
    let n: number;
    let edited = false;
    if (jobOverrides[id] !== undefined) {
      n = jobOverrides[id];
      edited = true;
    } else {
      const earlier = jobSites.find((j) => distance(j.site, v) <= RULES.sameJobSiteM);
      if (earlier) n = earlier.n;
      else {
        while (reserved.has(nextN)) nextN++;
        n = nextN++;
      }
    }
    jobSites.push({ site: v, n });
    mains.push({
      v,
      row: { id, kind: 'job', label: `${ordinal(n)} job`, pin: String(n), jobNumber: n, labelEdited: edited, ...base },
    });
  }

  const rows: RouteRow[] = [];
  mains.forEach((m, i) => {
    rows.push(m.row);
    const next = mains[i + 1];
    if (next && m.v.leave !== undefined) {
      const t = Math.round(mins(next.v.arrive - m.v.leave));
      if (t > 0) rows.push({ id: `transit-${minuteOfDay(m.v.leave)}`, kind: 'transit', label: 'Transit', minutes: t });
    }
  });
  return rows;
}
