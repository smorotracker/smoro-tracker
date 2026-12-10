import { RULES } from './rules';
import { weekday } from './time';

// Pay rates the person set in Profile. Defaults to the rules (codie's own rate).
// Overtime is time and a half of the ordinary rate. Display only: never changes hours.
// Saturday, Sunday and public holiday rates are the person's own $/h (codie, 10 Dec 2026):
// Smoro never guesses an award rate. Not set = that day is paid like a weekday.

let ordinary: number = RULES.ordinaryRate;
export type DayRates = { sat?: number; sun?: number; holiday?: number };
let special: DayRates = {};

export const OVERTIME_MULTIPLIER = RULES.overtimeRate / RULES.ordinaryRate; // 1.5

const ok = (r: number | undefined) => (r && r > 0 && r < 1000 ? r : undefined);

export function setOrdinaryRate(rate: number | undefined) {
  ordinary = ok(rate) ?? RULES.ordinaryRate;
}

export function setDayRates(r: DayRates | undefined) {
  special = { sat: ok(r?.sat), sun: ok(r?.sun), holiday: ok(r?.holiday) };
}

export const rates = () => ({ ordinary, overtime: ordinary * OVERTIME_MULTIPLIER, ...special });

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

export const KIND_LABEL: Record<PayKind, string> = { weekday: 'Ordinary', sat: 'Saturday', sun: 'Sunday', holiday: 'Public holiday' };
