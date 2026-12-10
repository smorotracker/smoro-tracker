import { RULES } from './rules';

// Pay rates the person set in Settings. Defaults to the rules (codie's own rate).
// Overtime is time and a half of the ordinary rate. Display only: never changes hours.

let ordinary: number = RULES.ordinaryRate;

export const OVERTIME_MULTIPLIER = RULES.overtimeRate / RULES.ordinaryRate; // 1.5

export function setOrdinaryRate(rate: number | undefined) {
  ordinary = rate && rate > 0 && rate < 1000 ? rate : RULES.ordinaryRate;
}

export const rates = () => ({ ordinary, overtime: ordinary * OVERTIME_MULTIPLIER });
