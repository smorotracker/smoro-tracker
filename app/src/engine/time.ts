// Brisbane has no daylight saving, so a fixed +10:00 offset is exact.
export const BRISBANE_OFFSET_MS = 10 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Minutes after local midnight. */
export function localMinutes(t: number): number {
  return Math.floor((((t + BRISBANE_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS / 60000);
}

/** YYYY-MM-DD in Brisbane. */
export function localDate(t: number): string {
  return new Date(t + BRISBANE_OFFSET_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, in Brisbane. */
export function localWeekday(t: number): number {
  return new Date(t + BRISBANE_OFFSET_MS).getUTCDay();
}

/** Epoch ms for a Brisbane local date and time, e.g. at('2026-12-08', '06:30'). */
export function at(date: string, hhmm: string): number {
  return Date.parse(`${date}T${hhmm}:00+10:00`);
}

/** Epoch ms of local midnight that starts the given Brisbane date. */
export function startOfLocalDay(date: string): number {
  return at(date, '00:00');
}

/** The pay week (YYYY-MM-DD of its first day) that a date falls in. */
export function payWeekStart(date: string, startsOn: number): string {
  const t = startOfLocalDay(date);
  const back = (localWeekday(t) - startsOn + 7) % 7;
  return localDate(t - back * DAY_MS);
}
