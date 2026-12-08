import { BRISBANE_OFFSET_MS } from '../engine';

export const ORANGE = '#FF6A00';
export const INK = '#111111';
export const GREY = '#F2F2F2';
export const MUTED = '#6B6B6B';

/** 24 h time in Brisbane, e.g. 06:20. */
export function hm(t: number | null | undefined): string {
  if (t === null || t === undefined) return '--:--';
  return new Date(t + BRISBANE_OFFSET_MS).toISOString().slice(11, 16);
}

/** Hours with 2 decimals, e.g. 7.60. */
export const hours = (min: number) => (min / 60).toFixed(2);

/** Short length of time, e.g. 3h 20m or 45m. */
export function span(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** e.g. Tue 8 Dec */
export function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export const money = (n: number) => `$${n.toFixed(2)}`;
