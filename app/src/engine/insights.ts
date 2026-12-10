import { overtimeAfterMins } from './rates';
import { workWeek } from './workWeek';
import { fmtMins, fmtTime, MIN } from './time';
import { DayResult, Shift } from './types';

// Small helpers for the Workday screen. Display only: never feed back into the rules.

/** When today's paid time reaches your usual hours (7h 36m by default), counting lunch. */
export function fullDayAt(sh: Shift): number {
  const lunch = sh.lunchMins.source === 'you' ? sh.lunchMins.final : workWeek().lunchMins; // a full day is over 5 h, so lunch applies
  return sh.start.final + (overtimeAfterMins() + lunch) * MIN;
}

export type ShiftAlert = { kind: 'on' | 'off'; title: string; body: string };

/**
 * A heads-up when Smoro first sees you clocked on, and when the day is done,
 * so you know it's working without opening the app. Each is sent once a day.
 */
export function shiftAlert(r: DayResult, sent: { on?: boolean; off?: boolean }): ShiftAlert | null {
  const sh = r.shift;
  if (!sh || r.dayOff) return null;
  const done = (r.status === 'finished' || r.status === 'closed') && sh.finish.final !== null;
  if (done && !sent.off) {
    return {
      kind: 'off',
      title: `Off at ${fmtTime(sh.finish.final!)} · ${fmtMins(r.paidMins)} today`,
      body: sh.finishEstimated ? 'The finish time is a guess. Tap to check it.' : 'All saved. Tap to see your day.',
    };
  }
  if (!done && !sent.on) {
    return { kind: 'on', title: `On since ${fmtTime(sh.start.final)}`, body: 'Smoro is counting your hours. Nothing to do.' };
  }
  return null;
}
