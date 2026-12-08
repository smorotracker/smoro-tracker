import type { Settings } from './settings';
import { payWeekStart } from './time';
import type { DayResult } from './types';

export interface PayEstimate {
  weekStart: string;
  ordinaryHours: number;
  overtimeHours: number;
  /** Display only. Always labelled "Estimate" in the UI (rule 10). */
  estimate: number;
}

/** Rule 10: sums days into pay weeks (Thursday to Wednesday by default). */
export function payByWeek(days: DayResult[], settings: Settings): PayEstimate[] {
  const weeks = new Map<string, PayEstimate>();
  for (const d of days) {
    const key = payWeekStart(d.date, settings.payWeekStartsOn);
    const w = weeks.get(key) ?? { weekStart: key, ordinaryHours: 0, overtimeHours: 0, estimate: 0 };
    w.ordinaryHours += d.ordinaryMinutes / 60;
    w.overtimeHours += d.overtimeMinutes / 60;
    weeks.set(key, w);
  }
  return [...weeks.values()]
    .map((w) => ({
      ...w,
      estimate: Math.round((w.ordinaryHours * settings.ordinaryRate + w.overtimeHours * settings.overtimeRate) * 100) / 100,
    }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
