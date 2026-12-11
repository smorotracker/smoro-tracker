// Breaks (codie, 11 Dec 2026). GPS can't tell lunch on site from work, so Smoro uses
// four parts, each with its own switch in Profile › Breaks:
//  1. Take the break off long days: no break seen on a day of 5 h or more = your usual length.
//  2. Spot breaks: a 20–45 min stop away from your jobs and saved places, between two lots of
//     work. Inside your usual break time it's logged as a break (tap to undo). Outside it,
//     Smoro asks "Were you on break?".
//  3. Start / End break by hand: Workday button, Siri, Shortcuts, the Action Button.
//  4. Check my breaks: the weekly Hours check flags no break, two breaks, or one over 45 min.
// A break you recorded (by hand, or a stop you said Yes to) replaces the usual length with
// the real time. Paid breaks are still shown, they just aren't taken off.

export type BreakSettings = {
  mins: number; // usual length
  paid: boolean; // paid breaks aren't taken off your hours
  from: number; // usual break time starts, minute of the day
  to: number; // and ends
  autoDeduct: boolean;
  detect: boolean;
  quick: boolean; // Start break button, Siri, Action Button
  check: boolean; // Hours check findings
};

export const DEFAULT_BREAKS: BreakSettings = {
  mins: 30,
  paid: false,
  from: 11 * 60 + 30,
  to: 13 * 60 + 30,
  autoDeduct: true,
  detect: true,
  quick: true,
  check: true,
};

export const BREAK_STOP_MIN = 20; // a stop this long could be a break
export const BREAK_STOP_MAX = 45; // longer than this is a job
export const LONG_BREAK_MINS = 45; // Hours check: a break over this is worth a look
export const BREAK_CAP_FACTOR = 3; // a hand break never ended stops at 3× your usual length

let cfg: BreakSettings = DEFAULT_BREAKS;

const okMin = (m: unknown, d: number) => (typeof m === 'number' && Number.isInteger(m) && m >= 0 && m < 24 * 60 ? m : d);

export function setBreaks(p?: Partial<BreakSettings>) {
  const d = DEFAULT_BREAKS;
  const mins = p?.mins;
  const from = okMin(p?.from, d.from);
  const to = okMin(p?.to, d.to);
  cfg = {
    mins: typeof mins === 'number' && Number.isInteger(mins) && mins >= 0 && mins <= 120 ? mins : d.mins,
    paid: p?.paid ?? d.paid,
    from: to > from ? from : d.from,
    to: to > from ? to : d.to,
    autoDeduct: p?.autoDeduct ?? d.autoDeduct,
    detect: p?.detect ?? d.detect,
    quick: p?.quick ?? d.quick,
    check: p?.check ?? d.check,
  };
}

export const breaks = () => cfg;

/** A break the day knows about. */
export type BreakEntry = {
  start: number;
  end: number; // still on break: now (or the cap)
  open?: boolean; // started by hand, not ended yet
  source: 'stop' | 'you'; // a stop Smoro spotted (or you said Yes to), or one you started
  id?: string; // the stop's row id, for "Not a break"
};

export const breakMins = (b: BreakEntry) => Math.max(0, Math.round((b.end - b.start) / 60_000));

/** "11:30 am – 1:30 pm" style label for a minute range. */
export function windowText(from = cfg.from, to = cfg.to): string {
  const f = (m: number) => {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
  };
  return `${f(from)} – ${f(to)}`;
}
