import { weekday } from './time';
import { workWeek } from './workWeek';

// Pay rates, all set by each person in Profile › Pay. Display only: never changes hours.
// Smoro has no built-in pay rate: until you type yours, pay isn't shown (demo data uses a
// sample rate). Overtime starts after your usual hours a day (Profile › Work week) and is
// paid in steps you set, e.g. time and a half for the first 2 hours, then double time.
// Saturday, Sunday and public holiday rates are your own $/h. Not set = paid like a weekday.

export const DEMO_RATE = 32;

/** One overtime step: `mins` minutes at `x` times your rate. The last step has no end. */
export type OvertimeStep = { mins?: number; x: number };
export const DEFAULT_OVERTIME: OvertimeStep[] = [{ mins: 120, x: 1.5 }, { x: 2 }];

export type DayRates = { sat?: number; sun?: number; holiday?: number };

let ordinary: number | undefined;
let steps: OvertimeStep[] = DEFAULT_OVERTIME;
let special: DayRates = {};

const ok = (r: number | undefined) => (r && r > 0 && r < 1000 ? r : undefined);

export function setOrdinaryRate(rate: number | undefined) {
  ordinary = ok(rate);
}

/** Overtime steps from Profile. Bad input falls back to the default. */
export function setOvertime(s: OvertimeStep[] | undefined) {
  const clean = (s ?? []).filter((x) => x && x.x >= 1 && x.x <= 5).map((x, i, a) => (i < a.length - 1 ? { mins: x.mins && x.mins > 0 ? x.mins : 60, x: x.x } : { x: x.x }));
  steps = clean.length ? clean : DEFAULT_OVERTIME;
}

export function setDayRates(r: DayRates | undefined) {
  special = { sat: ok(r?.sat), sun: ok(r?.sun), holiday: ok(r?.holiday) };
}

/** True once the person has a rate (or is in the demo). */
export const rateSet = () => ordinary !== undefined;

export const overtimeSteps = () => steps;

/** Overtime starts after the usual hours a day from the work week. */
export const overtimeAfterMins = () => Math.round(workWeek().hoursPerDay * 60);

export const rates = () => ({
  ordinary,
  overtime: ordinary === undefined ? undefined : ordinary * steps[0].x, // first overtime step
  ...special,
});

export type PayKind = 'weekday' | 'sat' | 'sun' | 'holiday';

/** Which rate a day is paid at. A public holiday wins over a weekend. */
export function payKind(day: string, holiday?: string): PayKind {
  if (holiday && special.holiday) return 'holiday';
  const w = weekday(day);
  if (w === 6 && special.sat) return 'sat';
  if (w === 0 && special.sun) return 'sun';
  return 'weekday';
}

/** The flat $/h for a special day, or undefined for a normal day (ordinary + overtime). */
export const flatRate = (k: PayKind) => (k === 'weekday' ? undefined : special[k]);

/** Overtime minutes split into the steps, with the $/h for each. */
export function overtimeSplit(otMins: number): { mins: number; x: number; rate: number }[] {
  const out: { mins: number; x: number; rate: number }[] = [];
  let left = otMins;
  for (const st of steps) {
    if (left <= 0) break;
    const m = st.mins === undefined ? left : Math.min(left, st.mins);
    out.push({ mins: m, x: st.x, rate: (ordinary ?? 0) * st.x });
    left -= m;
  }
  return out;
}

export const KIND_LABEL: Record<PayKind, string> = { weekday: 'Ordinary', sat: 'Saturday', sun: 'Sunday', holiday: 'Public holiday' };

/** "1.5× for 2 h, then 2×" */
export function overtimeText(s: OvertimeStep[] = steps): string {
  const x = (n: number) => `${n}×`;
  return s.map((st) => (st.mins === undefined ? x(st.x) : `${x(st.x)} for ${Math.round((st.mins / 60) * 10) / 10} h`)).join(', then ');
}
