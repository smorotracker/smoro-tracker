import { holidayName } from './holidays';
import { RULES } from './rules';
import { distance } from './geo';
import { buildRows, buildVisits, joinStops, stopId, Visit } from './stops';
import { at, dayStart, DAY_MS, fmtTime, isWeekday, MIN, minuteOfDay } from './time';
import {
  DayOff,
  DayResult,
  EarlyStart,
  Field,
  FrozenDay,
  Override,
  Overrides,
  PathPoint,
  Ping,
  Place,
  RouteRow,
  Shift,
} from './types';

export type DayInput = {
  day: string;
  pings: Ping[]; // this day's pings (plus the last ping of the day before, if any)
  places: Place[];
  now: number;
  overrides?: Overrides;
  dayOff?: DayOff;
  earlyAnswer?: 'yes' | 'no'; // answer to "finishing early today?"
  frozen?: FrozenDay; // set once the day is closed
  showHolidays?: boolean;
  foodFuel?: Record<string, boolean>; // EarlyStart.key -> a servo / cafe / shop is there
};

export const foodFuelKey = (lat: number, lon: number) => `${lat.toFixed(4)},${lon.toFixed(4)}`;

const WORK = new Set(['job', 'shed', 'wholesaler']);

function field<T>(auto: T, ov: Override<T> | undefined, label: string, skipped: string[], fmt: (v: T) => string): Field<T> {
  if (!ov) return { auto, final: auto, source: 'auto' };
  if (ov.autoAtEdit !== auto) skipped.push(`${label}: auto would now be ${fmt(auto)} (kept ${fmt(ov.value)})`);
  return { auto, final: ov.value, source: 'codie', editedAt: ov.at };
}

const fmtT = (v: number | null) => (v === null ? '—' : fmtTime(v));

export function pay(paidMins: number) {
  const ordinaryMins = Math.min(paidMins, RULES.overtimeAfterMins);
  const overtimeMins = Math.max(0, paidMins - RULES.overtimeAfterMins);
  return {
    ordinaryMins,
    overtimeMins,
    pay: (ordinaryMins / 60) * RULES.ordinaryRate + (overtimeMins / 60) * RULES.overtimeRate,
  };
}

/** Thin the ping trail for drawing on the map. */
function makePath(pings: Ping[], from: number, to: number): PathPoint[] {
  return pings
    .filter((p) => p.kind !== 'exit' && p.t >= from && p.t < to)
    .sort((a, b) => a.t - b.t)
    .map((p) => [p.lat, p.lon, p.t] as PathPoint);
}

type Auto = {
  rows: RouteRow[];
  path: PathPoint[];
  start: number | null;
  finish: number | null;
  finishEstimated: boolean;
  homeAfter?: RouteRow;
  earlyStarts: EarlyStart[];
};

/**
 * "Start earlier?" (Muse tracker spec 030): short unnamed morning stops before clock-on.
 * Only offers. Codie taps "Start here" to use one. Food / fuel stops are filtered later.
 */
function findEarlyStarts(stops: Visit[], dayFrom: number, day: string, clockOn: number | null, pings: Ping[]): EarlyStart[] {
  const noon = at(day, 0, RULES.clockOnToMin);
  const ref = clockOn ?? noon;
  const lastNight = pings.filter((p) => p.t < dayFrom && p.kind !== 'exit').sort((a, b) => b.t - a.t)[0];
  const today = stops.filter((v) => v.arrive >= dayFrom);
  const out: EarlyStart[] = [];
  today.forEach((v, i) => {
    if (v.place || v.leave === undefined) return; // saved places have their own rules; still there = can't measure
    const m = minuteOfDay(v.arrive);
    if (m < RULES.clockOnFromMin || v.arrive >= noon || v.arrive >= ref) return;
    const minutes = (v.leave - v.arrive) / MIN;
    if (minutes < RULES.earlyStartMinMins || minutes > RULES.earlyStartMaxMins + 0.99) return;
    if (i === 0 && lastNight && distance(lastNight, v) <= RULES.overnightM) return; // slept there
    out.push({ id: stopId('stop', v.arrive), arrive: v.arrive, minutes: Math.round(minutes), lat: v.lat, lon: v.lon, key: foodFuelKey(v.lat, v.lon) });
  });
  // Keep the ones nearest the clock-on, shown in time order.
  return out
    .sort((a, b) => b.arrive - a.arrive)
    .slice(0, RULES.earlyStartMax)
    .sort((a, b) => a.arrive - b.arrive);
}

/** The auto part: what the pings alone say. */
function autoDay(input: DayInput, cutoff: number): Auto {
  const { day, places, now, overrides } = input;
  const start = dayStart(day);
  const end = start + DAY_MS;
  // Today, or a half day cut short: the last stop has no leaving time yet.
  const ongoing = now < end || cutoff < end;
  const pings = input.pings.filter((p) => p.t < Math.min(end, cutoff));

  const visits = buildVisits(pings, places, ongoing);
  const stops = joinStops(visits, Math.min(now, cutoff));
  const jobOv: Record<string, number> = {};
  for (const [id, o] of Object.entries(overrides?.jobLabels ?? {})) jobOv[id] = o.value;
  const rows = buildRows(stops, Math.min(now, cutoff), jobOv);
  const path = makePath(pings, start, end);

  // Rule 1: clock-on = first work stop arriving 5:00am–12:00pm.
  // Rule 8: wholesalers only clock on Mon–Fri.
  const clockOn = rows.find((r) => {
    if (!WORK.has(r.kind) || r.arrive === undefined) return false;
    const m = minuteOfDay(r.arrive);
    if (r.arrive < start || m < RULES.clockOnFromMin || m > RULES.clockOnToMin) return false;
    return r.kind !== 'wholesaler' || isWeekday(day);
  });
  const early = (on: number | null) => findEarlyStarts(stops, start, day, on, input.pings);
  if (!clockOn) return { rows, path, start: null, finish: null, finishEstimated: false, earlyStarts: early(null) };

  // Rule 2: finish = leaving the last work site. Never home arrival.
  const after = rows.slice(rows.indexOf(clockOn));
  const lastWork = [...after].reverse().find((r) => WORK.has(r.kind))!;
  let finish = lastWork.leave ?? null;
  let finishEstimated = !!lastWork.leaveEstimated;

  // Half day off with an open shift: finish at the cut-off.
  if (finish === null && cutoff < end) {
    finish = cutoff;
    finishEstimated = false;
  }
  // Closer time passed while still "at" the site: use the last ping there.
  if (finish === null && now >= at(day, 0, RULES.closerMin)) {
    finish = Math.max(lastWork.arrive!, ...pings.filter((p) => p.t >= lastWork.arrive!).map((p) => p.t));
    finishEstimated = true;
  }

  const homeAfter =
    finish !== null ? after.find((r) => r.kind === 'home' && r.arrive !== undefined && r.arrive >= finish!) : undefined;

  return { rows, path, start: clockOn.arrive!, finish, finishEstimated, homeAfter, earlyStarts: early(clockOn.arrive!) };
}

export function computeDay(input: DayInput): DayResult {
  const { day, now, overrides, dayOff, frozen } = input;
  const skipped: string[] = [];
  const holiday = input.showHolidays === false ? undefined : holidayName(day);
  const end = dayStart(day) + DAY_MS;

  const empty: DayResult = {
    day,
    status: 'none',
    rows: [],
    path: [],
    shift: null,
    paidMins: 0,
    ordinaryMins: 0,
    overtimeMins: 0,
    pay: 0,
    closeable: false,
    askEarlyHome: false,
    dayOff,
    holiday,
    earlyStarts: [],
    skipped,
  };

  // Rule 9: day off. Full day = no tracking at all.
  if (dayOff && !dayOff.half && !frozen) return { ...empty, status: 'dayoff' };

  let a: Auto;
  if (frozen) {
    // Rule 4: closed days never reopen. Only Codie's edits change them.
    a = {
      rows: frozen.rows,
      path: frozen.path,
      start: frozen.startAuto,
      finish: frozen.finishAuto,
      finishEstimated: frozen.finishEstimated,
      earlyStarts: frozen.earlyStarts ?? [],
    };
  } else {
    const cutoff = dayOff?.half ? dayOff.at : Infinity;
    a = autoDay(input, cutoff);
  }

  // Drop food / fuel stops, and any at or after the start now in use.
  const offers = (startFinal: number | null) =>
    dayOff
      ? []
      : a.earlyStarts.filter((e) => !input.foodFuel?.[e.key] && (startFinal === null || e.arrive < startFinal));

  if (a.start === null && !overrides?.start) {
    return { ...empty, earlyStarts: offers(null), rows: a.rows, path: a.path, status: frozen ? 'closed' : dayOff ? 'dayoff' : 'none', closeable: !frozen && now >= end };
  }

  const start = field<number>(a.start ?? overrides!.start!.value, overrides?.start, 'Start', skipped, fmtT);
  const finish = field<number | null>(a.finish, overrides?.finish as Override<number | null> | undefined, 'Finish', skipped, fmtT);

  // Rule 5: lunch 30 min once on a day of 5 h or more. His edit wins.
  const spanMins = ((finish.final ?? Math.min(now, end)) - start.final) / MIN;
  const lunchAuto = spanMins >= RULES.lunchAfterMins ? RULES.lunchMins : 0;
  const lunchMins = field<number>(lunchAuto, overrides?.lunchMins, 'Lunch', skipped, (v) => `${v}m`);

  const paidMins = Math.max(0, Math.round(spanMins - lunchMins.final));
  // Home-gap check (Muse tracker): home over an hour after leaving site.
  const homeArrive = a.homeAfter?.arrive;
  const homeLate =
    finish.source === 'auto' && finish.final !== null && homeArrive !== undefined && (homeArrive - finish.final) / MIN > RULES.homeLateMins;
  const shift: Shift = { start, finish, lunchMins, finishEstimated: a.finishEstimated && finish.source === 'auto', homeLate };

  // Rule 3: home before 3pm asks once; at/after 3pm closes straight away.
  let closeable = false;
  let askEarlyHome = false;
  if (!frozen) {
    if (now >= end || now >= at(day, 0, RULES.closerMin) || (dayOff?.half && finish.final !== null)) closeable = true;
    else if (finish.final !== null && a.homeAfter?.arrive !== undefined) {
      if (minuteOfDay(a.homeAfter.arrive) >= RULES.homeCutoffMin) closeable = true;
      else if (input.earlyAnswer === 'yes') closeable = true;
      else if (input.earlyAnswer === undefined) askEarlyHome = true;
    }
  }

  const status = frozen ? 'closed' : finish.final === null ? 'open' : closeable ? 'finished' : 'open';

  return {
    ...empty,
    status,
    rows: a.rows,
    path: a.path,
    shift,
    paidMins,
    ...pay(paidMins),
    closeable,
    askEarlyHome,
    earlyStarts: offers(start.final),
    startPicked: !!overrides?.startFrom && start.source === 'codie',
  };
}

/** Snapshot to store when a day closes. */
export function freeze(input: DayInput): FrozenDay {
  const cutoff = input.dayOff?.half ? input.dayOff.at : Infinity;
  const a = input.dayOff && !input.dayOff.half ? null : autoDay(input, cutoff);
  return {
    rows: a?.rows ?? [],
    path: a?.path ?? [],
    startAuto: a?.start ?? null,
    finishAuto: a?.finish ?? null,
    finishEstimated: a?.finishEstimated ?? false,
    earlyStarts: a?.earlyStarts ?? [],
    closedAt: input.now,
  };
}
