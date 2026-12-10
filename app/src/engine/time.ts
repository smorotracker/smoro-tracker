import { workWeek } from './workWeek';
// All times are Australia/Brisbane: UTC+10, no daylight saving.
// Times are stored as epoch milliseconds. Days are "YYYY-MM-DD" keys.

export const TZ_OFFSET_MS = 10 * 3600_000;
export const MIN = 60_000;
export const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(t: number): string {
  const d = new Date(t + TZ_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function dayStart(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - TZ_OFFSET_MS;
}

/** Epoch ms for a Brisbane clock time on a day. */
export function at(day: string, h: number, m = 0): number {
  return dayStart(day) + (h * 60 + m) * MIN;
}

export function minuteOfDay(t: number): number {
  const d = new Date(t + TZ_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(day: string): number {
  return new Date(dayStart(day) + TZ_OFFSET_MS).getUTCDay();
}

export const isWeekday = (day: string) => {
  const w = weekday(day);
  return w >= 1 && w <= 5;
};

export function addDays(day: string, n: number): string {
  return dayKey(dayStart(day) + n * DAY_MS);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((dayStart(b) - dayStart(a)) / DAY_MS);
}

/** Pay weeks run Thursday to Wednesday. Returns the Thursday. */
/** First day of the pay week holding `day` (Thursday unless changed in Profile > Work week). */
export function payWeekStart(day: string): string {
  const back = (weekday(day) - workWeek().startDay + 7) % 7;
  return addDays(day, -back);
}

export function fmtTime(t: number): string {
  const mod = minuteOfDay(t);
  const h24 = Math.floor(mod / 60);
  const m = mod % 60;
  const h = h24 % 12 || 12;
  return `${h}:${pad(m)}${h24 < 12 ? 'am' : 'pm'}`;
}

export function fmtMins(mins: number): string {
  const total = Math.max(0, Math.round(mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${pad(m)}m`;
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const dateNum = (day: string) => Number(day.slice(8, 10));
export const monthIdx = (day: string) => Number(day.slice(5, 7)) - 1;

/** "Tuesday 8 December" */
export const fmtDayLong = (day: string) => `${DAY_LONG[weekday(day)]} ${dateNum(day)} ${MONTH_LONG[monthIdx(day)]}`;

/** "3 Dec" */
export const fmtDayShort = (day: string) => `${dateNum(day)} ${MONTH_SHORT[monthIdx(day)]}`;
