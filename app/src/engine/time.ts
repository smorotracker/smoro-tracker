import { workWeek } from './workWeek';
// Times follow the phone's Australian time zone (set at start-up with setTimeZone).
// Default and fallback: Australia/Brisbane, UTC+10 with no daylight saving.
// NSW, VIC, ACT, SA and TAS change their clocks: a day there can be 23 or 25 hours long,
// so days are worked out from calendar dates, never by adding 24 hours.
// Times are stored as epoch milliseconds. Days are "YYYY-MM-DD" keys.

export const MIN = 60_000;
export const DAY_MS = 86_400_000;
const HOUR = 3_600_000;
const BRISBANE = 'Australia/Brisbane';

const pad = (n: number) => String(n).padStart(2, '0');

let zone = BRISBANE;
let fmt: Intl.DateTimeFormat | null = null; // null = fixed UTC+10
const cache = new Map<number, number>();

/** Use the phone's time zone if it's an Australian one. Anything else keeps Brisbane. */
export function setTimeZone(tz: string | undefined) {
  const next = tz && /^Australia\//.test(tz) ? tz : BRISBANE;
  if (next === zone) return;
  cache.clear();
  zone = next;
  fmt = null;
  if (zone === BRISBANE) return;
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    });
    if (!Number.isFinite(offsetWith(f, Date.UTC(2026, 0, 1)))) throw new Error('no time zones');
    fmt = f;
  } catch {
    zone = BRISBANE; // this phone can't do time zones: stay on Brisbane time
  }
}
export const timeZone = () => zone;

function offsetWith(f: Intl.DateTimeFormat, t: number): number {
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(new Date(t))) if (x.type !== 'literal') p[x.type] = Number(x.value);
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
  return local - Math.floor(t / MIN) * MIN;
}

/** Milliseconds the local clock is ahead of UTC at time t. */
export function offsetAt(t: number): number {
  if (!fmt) return 10 * HOUR;
  const k = Math.floor(t / (15 * MIN)); // clocks only change on the quarter hour
  let o = cache.get(k);
  if (o === undefined) {
    o = offsetWith(fmt, t);
    if (cache.size > 5000) cache.clear();
    cache.set(k, o);
  }
  return o;
}

/** Epoch ms for a local clock time. Minutes can run past 59 or past midnight. */
function localToUtc(y: number, mo: number, d: number, h: number, mi: number): number {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const first = wall - offsetAt(wall - 10 * HOUR);
  return wall - offsetAt(first);
}

const local = (t: number) => new Date(t + offsetAt(t));

export function dayKey(t: number): string {
  const d = local(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

export function dayStart(day: string): number {
  const [y, m, d] = parts(day);
  return localToUtc(y, m, d, 0, 0);
}

/** Start of the next day (24 h later, or 23/25 h when the clocks change). */
export const dayEnd = (day: string) => dayStart(addDays(day, 1));

/** Epoch ms for a local clock time on a day. */
export function at(day: string, h: number, m = 0): number {
  const [y, mo, d] = parts(day);
  return localToUtc(y, mo, d, h, m);
}

export function minuteOfDay(t: number): number {
  const d = local(t);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(day: string): number {
  const [y, m, d] = parts(day);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const isWeekday = (day: string) => {
  const w = weekday(day);
  return w >= 1 && w <= 5;
};

export function addDays(day: string, n: number): string {
  const [y, m, d] = parts(day);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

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
