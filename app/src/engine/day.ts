import { flatRate, overtimeAfterMins, overtimeSplit, PayKind, payKind, rates } from './rates';
import { workWeek } from './workWeek';
import { holidayName } from './holidays';
import { RULES } from './rules';
import { buildRows, buildVisits, joinStops } from './stops';
import { at, dayEnd, dayStart, fmtTime, isWeekday, MIN, minuteOfDay } from './time';
import {
  DayOff,
  DayResult,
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
};

const WORK = new Set(['job', 'shed', 'wholesaler']);

function field<T>(auto: T, ov: Override<T> | undefined, label: string, skipped: string[], fmt: (v: T) => string): Field<T> {
  if (!ov) return { auto, final: auto, source: 'auto' };
  if (ov.autoAtEdit !== auto) skipped.push(`${label}: auto would now be ${fmt(auto)} (kept ${fmt(ov.value)})`);
  return { auto, final: ov.value, source: 'you', editedAt: ov.at };
}

const fmtT = (v: number | null) => (v === null ? '—' : fmtTime(v));

/** Rule 10. A weekday: your rate up to your usual hours, then overtime in your steps.
 *  A Saturday, Sunday or public holiday with your own rate set: every paid hour at that rate.
 *  No rate set yet: hours still split, pay is 0. */
export function pay(paidMins: number, kind: PayKind = 'weekday') {
  const flat = flatRate(kind);
  if (flat !== undefined) return { ordinaryMins: 0, overtimeMins: 0, specialMins: paidMins, kind, ot: [], pay: (paidMins / 60) * flat };
  const after = overtimeAfterMins();
  const ordinaryMins = Math.min(paidMins, after);
  const overtimeMins = Math.max(0, paidMins - after);
  const ot = overtimeSplit(overtimeMins);
  return {
    ordinaryMins,
    overtimeMins,
    specialMins: 0,
    kind,
    ot,
    pay: (ordinaryMins / 60) * (rates().ordinary ?? 0) + ot.reduce((a, x) => a + (x.mins / 60) * x.rate, 0),
  };
}

/** A worked-out day's pay, at the rate for that day. */
export const dayPay = (d: Pick<DayResult, 'day' | 'paidMins' | 'holiday'>) => pay(d.paidMins, payKind(d.day, d.holiday));

/** Thin the ping trail for drawing on the map. */
function makePath(pings: Ping[], from: number, to: number): PathPoint[] {
  return pings
    .filter((p) => p.kind !== 'exit' && p.t >= from && p.t < to)
    .sort((a, b) => a.t - b.t)
    .map((p) => [p.lat, p.lon, p.t] as PathPoint);
}

type Auto = { rows: RouteRow[]; path: PathPoint[]; start: number | null; finish: number | null; finishEstimated: boolean; homeAfter?: RouteRow };

/** The auto part: what the pings alone say. */
function autoDay(input: DayInput, cutoff: number): Auto {
  const { day, places, now, overrides } = input;
  const start = dayStart(day);
  const end = dayEnd(day);
  // Today, or a half day cut short: the last stop has no leaving time yet.
  const ongoing = now < end || cutoff < end;
  // From the Muse tracker (Spec 017): a fuzzy fix can't prove where they were. GPS readings
  // worse than this are left out of stops and times. Fence enter/exit events always count.
  const pings = input.pings.filter((p) => p.t < Math.min(end, cutoff) && (p.kind === 'enter' || p.kind === 'exit' || p.acc === undefined || p.acc <= RULES.maxAccuracyM));

  const visits = buildVisits(pings, places, ongoing);
  const stops = joinStops(visits, Math.min(now, cutoff));
  const jobOv: Record<string, number> = {};
  for (const [id, o] of Object.entries(overrides?.jobLabels ?? {})) jobOv[id] = o.value;
  const rows = buildRows(stops, Math.min(now, cutoff), jobOv);
  const path = makePath(pings, start, end);

  // Rule 1: clock-on = first work stop arriving 5:00am–12:00pm.
  // Rule 8: wholesalers only clock on Mon–Fri, and only when the shed or a job follows
  // (codie, 10 Dec 2026): a supply run on the way to work starts the day; a lone stop doesn't.
  const clockOn = rows.find((r, i) => {
    if (!WORK.has(r.kind) || r.arrive === undefined) return false;
    const m = minuteOfDay(r.arrive);
    if (r.arrive < start || m < RULES.clockOnFromMin || m > RULES.clockOnToMin) return false;
    if (r.kind !== 'wholesaler') return true;
    return isWeekday(day) && rows.slice(i + 1).some((x) => x.kind === 'job' || x.kind === 'shed');
  });
  if (!clockOn) return { rows, path, start: null, finish: null, finishEstimated: false };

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

  return { rows, path, start: clockOn.arrive!, finish, finishEstimated, homeAfter };
}

export function computeDay(input: DayInput): DayResult {
  const { day, now, overrides, dayOff, frozen } = input;
  const skipped: string[] = [];
  const holiday = input.showHolidays === false ? undefined : holidayName(day);
  const end = dayEnd(day);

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
    skipped,
  };

  // Rule 9: day off. Full day = no tracking at all.
  if (dayOff && !dayOff.half && !frozen) return { ...empty, status: 'dayoff' };

  let a: Auto;
  if (frozen) {
    // Rule 4: closed days never reopen. Only the person's own edits change them.
    a = {
      rows: frozen.rows,
      path: frozen.path,
      start: frozen.startAuto,
      finish: frozen.finishAuto,
      finishEstimated: frozen.finishEstimated,
    };
  } else {
    const cutoff = dayOff?.half ? dayOff.at : Infinity;
    a = autoDay(input, cutoff);
  }

  if (a.start === null && !overrides?.start) {
    return { ...empty, rows: a.rows, path: a.path, status: frozen ? 'closed' : dayOff ? 'dayoff' : 'none', closeable: !frozen && now >= end };
  }

  const start = field<number>(a.start ?? overrides!.start!.value, overrides?.start, 'Start', skipped, fmtT);
  let finish = field<number | null>(a.finish, overrides?.finish as Override<number | null> | undefined, 'Finish', skipped, fmtT);
  // Clocked on by hand and not clocked off: the shift stays open, whatever GPS saw.
  // Once the day closes, GPS's leaving time (if any) fills in, marked "needs verifying".
  const handOpen = !!overrides?.open && !overrides?.finish;
  if (handOpen) finish = { auto: a.finish, final: frozen ? a.finish : null, source: 'you' };

  // Rule 5: unpaid lunch (30 min unless changed in Profile › Work week) once on a day of 5 h or more. Your edit wins.
  const spanMins = finish.final === null && frozen ? 0 : ((finish.final ?? Math.min(now, end)) - start.final) / MIN;
  const lunchAuto = spanMins >= RULES.lunchAfterMins ? workWeek().lunchMins : 0;
  const lunchMins = field<number>(lunchAuto, overrides?.lunchMins, 'Lunch', skipped, (v) => `${v}m`);

  const paidMins = Math.max(0, Math.round(spanMins - lunchMins.final));
  const shift: Shift = { start, finish, lunchMins, finishEstimated: (a.finishEstimated && finish.source === 'auto') || (handOpen && !!frozen) };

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
    ...(({ ordinaryMins, overtimeMins, pay: p }) => ({ ordinaryMins, overtimeMins, pay: p }))(pay(paidMins, payKind(day, holiday))),
    closeable,
    askEarlyHome,
    ...(handOpen && !frozen ? { clockedOn: true, ...(a.finish !== null ? { leftWhileOn: a.finish } : {}) } : {}),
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
    closedAt: input.now,
  };
}
