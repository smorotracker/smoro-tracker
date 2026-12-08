import { RULES } from './rules';
import { MIN } from './time';
import { Shift } from './types';

// Small helpers for the Workday screen. Display only: never feed back into the rules.

/** When today's paid time reaches a full ordinary day (7h 36m), counting lunch. */
export function fullDayAt(sh: Shift): number {
  const lunch = sh.lunchMins.source === 'codie' ? sh.lunchMins.final : RULES.lunchMins; // a full day is over 5 h, so lunch applies
  return sh.start.final + (RULES.overtimeAfterMins + lunch) * MIN;
}
