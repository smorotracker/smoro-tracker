import type { Settings } from './settings';
import { buildStays, joinShortGaps } from './stays';
import { localDate, localMinutes, localWeekday } from './time';
import type {
  DayOff,
  DayOverrides,
  DayResult,
  LocationEvent,
  RouteRow,
  Stay,
  StayRole,
  TimeField,
} from './types';

const MIN_MS = 60000;

export interface DecideOptions {
  /** Current time, for stays still in progress. */
  now: number;
  /** The last stored result for this day. A closed day never reopens (rule 4). */
  previous?: DayResult;
  overrides?: DayOverrides;
  dayOff?: DayOff;
  /**
   * Day-closer: once now passes this time, a day still open is closed at the
   * last work stay's leave time and flagged "needs verifying".
   */
  closeAt?: number;
}

interface Classified {
  stay: Stay;
  role: StayRole;
  isWork: boolean;
}

function roleOf(s: Stay, now: number, settings: Settings): StayRole {
  if (s.place) return s.place.kind;
  const end = s.depart ?? now;
  return end - s.arrive >= settings.minJobMinutes * MIN_MS ? 'job' : 'transit';
}

function classify(stays: Stay[], now: number, settings: Settings): Classified[] {
  return stays.map((stay) => {
    const role = roleOf(stay, now, settings);
    // Rules 6, 7, 8: jobs (30+ min), the Shed and wholesalers count as work.
    const isWork = role === 'job' || role === 'shed' || role === 'wholesaler';
    return { stay, role, isWork };
  });
}

/** Rule 1 (+ rule 8 for wholesalers): can this stay set clock-on? */
function canClockOn(c: Classified, settings: Settings): boolean {
  if (!c.isWork) return false;
  const m = localMinutes(c.stay.arrive);
  if (m < settings.clockOnFrom || m >= settings.clockOnUntil) return false;
  if (c.role === 'wholesaler') {
    const wd = localWeekday(c.stay.arrive);
    if (wd === 0 || wd === 6) return false;
  }
  return true;
}

function field(auto: number | null, override: number | undefined): TimeField {
  return override !== undefined
    ? { auto, final: override, source: 'codie' }
    : { auto, final: auto, source: 'auto' };
}

/** Rule 6: number jobs in time order, skipping hand-set numbers. */
function numberJobs(rows: Classified[], overrides: DayOverrides | undefined): Map<Stay, number> {
  const manual = overrides?.jobNumbers ?? {};
  const reserved = new Set(Object.values(manual));
  const out = new Map<Stay, number>();
  let next = 1;
  for (const c of rows) {
    if (c.role !== 'job') continue;
    const hand = manual[c.stay.arrive];
    if (hand !== undefined) {
      out.set(c.stay, hand);
      continue;
    }
    while (reserved.has(next)) next++;
    out.set(c.stay, next++);
  }
  return out;
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s} job`;
}

/** Rule 11: small stops between sites bunch into one Transit row. */
function buildRoute(rows: Classified[], jobs: Map<Stay, number>): RouteRow[] {
  const route: RouteRow[] = [];
  for (const c of rows) {
    const last = route[route.length - 1];
    if (c.role === 'transit') {
      if (last && last.role === 'transit') {
        last.depart = c.stay.depart;
        last.stops = (last.stops ?? 1) + 1;
      } else {
        route.push({
          role: 'transit',
          label: 'Transit',
          arrive: c.stay.arrive,
          depart: c.stay.depart,
          isWork: false,
          lat: c.stay.lat,
          lon: c.stay.lon,
          stops: 1,
        });
      }
      continue;
    }
    const jobNumber = jobs.get(c.stay);
    route.push({
      role: c.role,
      label: jobNumber !== undefined ? ordinal(jobNumber) : c.stay.place?.name ?? 'Stop',
      arrive: c.stay.arrive,
      depart: c.stay.depart,
      jobNumber,
      isWork: c.isWork,
      lat: c.stay.lat,
      lon: c.stay.lon,
    });
  }
  return route;
}

function withOverrides(prev: DayResult, overrides: DayOverrides | undefined, settings: Settings): DayResult {
  const start = field(prev.start.auto, overrides?.start);
  const finish = field(prev.finish.auto, overrides?.finish);
  return totals({ ...prev, start, finish }, overrides, settings, prev.lunchMinutes.auto);
}

/** Rules 5 and 10: lunch, then the 7.6 h ordinary / overtime split. */
function totals(
  day: DayResult,
  overrides: DayOverrides | undefined,
  settings: Settings,
  lunchAuto?: number,
): DayResult {
  const s = day.start.final;
  const f = day.finish.final;
  const worked = s !== null && f !== null ? Math.max(0, Math.round((f - s) / MIN_MS)) : 0;
  const auto = lunchAuto ?? (worked >= settings.lunchAfterMinutes ? settings.lunchMinutes : 0);
  const lunch =
    overrides?.lunchMinutes !== undefined
      ? { auto, final: overrides.lunchMinutes, source: 'codie' as const }
      : { auto, final: auto, source: 'auto' as const };
  const paid = Math.max(0, worked - lunch.final);
  const ordinary = Math.min(paid, settings.ordinaryDayMinutes);
  return {
    ...day,
    lunchMinutes: lunch,
    workedMinutes: worked,
    paidMinutes: paid,
    ordinaryMinutes: ordinary,
    overtimeMinutes: paid - ordinary,
  };
}

/**
 * The one decider: works out a day's hours from its raw events.
 * Pure function: same events + settings + options always give the same result.
 */
export function decideDay(
  date: string,
  events: LocationEvent[],
  settings: Settings,
  opts: DecideOptions,
): DayResult {
  const { now, previous, overrides, dayOff } = opts;

  // Rule 4: a closed day never reopens. Only his edits change it.
  if (previous && (previous.status === 'closed' || previous.status === 'dayOff')) {
    return withOverrides(previous, overrides, settings);
  }

  const dayEvents = events.filter((e) => localDate(e.t) === date);
  const stays = joinShortGaps(buildStays(dayEvents, settings), settings);
  const rows = classify(stays, now, settings);
  const route = buildRoute(rows, numberJobs(rows, overrides));

  const base: DayResult = {
    date,
    status: 'noWork',
    start: field(null, overrides?.start),
    finish: field(null, overrides?.finish),
    lunchMinutes: { auto: 0, final: 0, source: 'auto' },
    needsVerifying: false,
    workedMinutes: 0,
    paidMinutes: 0,
    ordinaryMinutes: 0,
    overtimeMinutes: 0,
    route,
    dayOff,
  };

  // Rule 9: a full day off disables tracking for that day.
  if (dayOff && dayOff.halfDayAt === undefined) {
    return { ...base, status: 'dayOff' };
  }

  const firstIdx = rows.findIndex((c) => canClockOn(c, settings));
  if (firstIdx === -1) return totals(base, overrides, settings);
  const startAt = rows[firstIdx].stay.arrive;

  let status: DayResult['status'] = 'open';
  let finishAt: number | null = null;
  let finishStay: Stay | undefined;

  // Rules 2 and 3: clock off when he leaves the last work site, decided by when he gets home.
  for (let i = firstIdx + 1; i < rows.length; i++) {
    if (rows[i].role !== 'home') continue;
    if (localMinutes(rows[i].stay.arrive) < settings.earlyHomeCutoff) continue; // early: ask, don't close
    const lastWork = [...rows.slice(firstIdx, i)].reverse().find((c) => c.isWork);
    if (lastWork?.stay.depart != null) {
      finishStay = lastWork.stay;
      finishAt = lastWork.stay.depart;
      status = 'closed';
    }
    break;
  }
  if (status === 'open') {
    const last = rows[rows.length - 1];
    if (last.role === 'home' && localMinutes(last.stay.arrive) < settings.earlyHomeCutoff) {
      status = 'askEarlyFinish';
    }
  }

  // Day-closer: still open at night → close at the last work stay, flagged.
  let closedByCloser = false;
  if (status !== 'closed' && opts.closeAt !== undefined && now >= opts.closeAt) {
    const lastWork = [...rows.slice(firstIdx)].reverse().find((c) => c.isWork);
    finishStay = lastWork?.stay;
    finishAt = lastWork ? lastWork.stay.depart ?? lastWork.stay.lastInside : null;
    status = 'closed';
    closedByCloser = true;
  }

  // Rule 9: half day keeps the morning; the shift ends when the button was pressed.
  if (dayOff?.halfDayAt !== undefined) {
    finishAt = finishAt === null ? dayOff.halfDayAt : Math.min(finishAt, dayOff.halfDayAt);
    finishStay = undefined;
    status = 'closed';
  }

  return totals(
    {
      ...base,
      status,
      start: field(startAt, overrides?.start),
      finish: field(finishAt, overrides?.finish),
      needsVerifying: closedByCloser || (finishStay?.departEstimated ?? false),
    },
    overrides,
    settings,
  );
}
