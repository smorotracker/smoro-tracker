// The person's work week (Profile > Work week). Display only: it sets the weekly target,
// which days count as work days, and the day the pay week starts. It never changes tracked times,
// and overtime still follows the award rule (after 7.6 h a day).

export type WorkWeek = {
  days: number[]; // work days, 0 = Sunday … 6 = Saturday
  hoursPerDay: number; // usual ordinary hours a day
  startDay: number; // first day of the pay week, 0 = Sunday … 6 = Saturday
};

export const DEFAULT_WORK_WEEK: WorkWeek = { days: [1, 2, 3, 4, 5], hoursPerDay: 7.6, startDay: 4 }; // Mon–Fri, 7.6 h, Thu–Wed

let ww: WorkWeek = DEFAULT_WORK_WEEK;

export function setWorkWeek(p?: Partial<WorkWeek>) {
  const days = (p?.days ?? DEFAULT_WORK_WEEK.days).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const hours = p?.hoursPerDay;
  const start = p?.startDay;
  ww = {
    days: [...new Set(days)].sort(),
    hoursPerDay: hours && hours > 0 && hours <= 16 ? hours : DEFAULT_WORK_WEEK.hoursPerDay,
    startDay: start !== undefined && Number.isInteger(start) && start >= 0 && start <= 6 ? start : DEFAULT_WORK_WEEK.startDay,
  };
}

export const workWeek = () => ww;

/** Ordinary hours for a full week, in minutes (Mon–Fri at 7.6 h = 38 h). */
export const weekTargetMins = () => Math.round(ww.days.length * ww.hoursPerDay * 60);

export const isWorkDay = (weekday: number) => ww.days.includes(weekday);

/** Hours as people say them: 38, 37.5, 7.6. */
export const fmtHours = (mins: number) => `${Math.round((mins / 60) * 10) / 10}h`;
