import { distanceM, matchPlace } from './geo';
import type { Settings } from './settings';
import type { LocationEvent, Stay } from './types';

const MIN_MS = 60000;

/**
 * Turns raw location events into stays.
 *
 * The phone is quiet while it sits still, so a stay usually has one ping on arrival
 * and nothing until the first ping somewhere else. The leave time is backdated from
 * that first outside ping by the drive time (rule 2), and flagged as an estimate
 * when the gap is long. A geofence exit gives an exact leave time.
 */
export function buildStays(events: LocationEvent[], settings: Settings): Stay[] {
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const stays: Stay[] = [];
  let cur: Stay | null = null;

  const close = (s: Stay, outside: LocationEvent | null, exact: boolean) => {
    if (!outside) return;
    s.firstOutside = outside.t;
    if (exact) {
      s.depart = outside.t;
      s.departEstimated = false;
      return;
    }
    const driveMs = (distanceM(s.lat, s.lon, outside.lat, outside.lon) / 1000 / settings.driveSpeedKmh) * 3600000;
    s.depart = Math.max(s.lastInside, outside.t - driveMs);
    s.departEstimated = outside.t - s.lastInside > settings.estimateGapMinutes * MIN_MS;
  };

  const open = (e: LocationEvent): Stay => {
    const byId = e.placeId ? settings.places.find((p) => p.id === e.placeId) : undefined;
    const place = byId ?? matchPlace(e.lat, e.lon, settings.places);
    return {
      lat: place?.lat ?? e.lat,
      lon: place?.lon ?? e.lon,
      arrive: e.t,
      lastInside: e.t,
      firstOutside: null,
      depart: null,
      departEstimated: false,
      place,
    };
  };

  for (const e of sorted) {
    if (!cur) {
      if (e.kind === 'exit' || e.kind === 'leave') continue; // a leave with nothing open tells us nothing new
      cur = open(e);
      stays.push(cur);
      continue;
    }
    const exactLeave =
      (e.kind === 'exit' && cur.place !== undefined && e.placeId === cur.place.id) ||
      (e.kind === 'leave' && distanceM(cur.lat, cur.lon, e.lat, e.lon) <= Math.max(cur.place?.radius ?? 0, settings.stayRadius));
    if (exactLeave) {
      close(cur, e, true);
      cur = null;
      continue;
    }
    const radius = cur.place ? Math.max(cur.place.radius, settings.stayRadius) : settings.stayRadius;
    const samePlace = e.placeId !== undefined && cur.place?.id === e.placeId;
    if (samePlace || distanceM(cur.lat, cur.lon, e.lat, e.lon) <= radius) {
      cur.lastInside = e.t;
      continue;
    }
    close(cur, e, false);
    cur = e.kind === 'exit' || e.kind === 'leave' ? null : open(e);
    if (cur) stays.push(cur);
  }
  return stays;
}

/** Same spot: same saved place, or two unsaved stays close together. */
function sameSpot(a: Stay, b: Stay, settings: Settings): boolean {
  if (a.place || b.place) return a.place?.id === b.place?.id;
  return distanceM(a.lat, a.lon, b.lat, b.lon) <= settings.stayRadius;
}

/**
 * Rule 1: short visits to the same site join if the gap is joinGapMinutes or less.
 * The joined stay keeps the first arrival.
 */
export function joinShortGaps(stays: Stay[], settings: Settings): Stay[] {
  const out: Stay[] = [];
  const isBlip = (x: Stay) =>
    !x.place && x.depart !== null && x.depart - x.arrive < settings.minJobMinutes * MIN_MS;
  for (const s of stays) {
    // Look back past drive-by blips (pings while driving) for the same spot.
    let i = out.length - 1;
    while (i >= 0 && isBlip(out[i]) && !sameSpot(out[i], s, settings)) i--;
    const prev = i >= 0 ? out[i] : undefined;
    if (
      prev &&
      prev.depart !== null &&
      sameSpot(prev, s, settings) &&
      s.arrive - prev.depart <= settings.joinGapMinutes * MIN_MS
    ) {
      out.length = i + 1; // the blips in between were part of the same visit
      prev.lastInside = s.lastInside;
      prev.firstOutside = s.firstOutside;
      prev.depart = s.depart;
      prev.departEstimated = s.departEstimated;
      continue;
    }
    out.push({ ...s });
  }
  return out;
}
