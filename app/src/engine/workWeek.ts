// The person's work week (Profile > Work week): work days, usual hours a day (overtime starts
// after these), the day the pay week starts, and unpaid lunch. Never changes tracked times.

export type WorkWeek = {
  days: number[]; // work days, 0 = Sunday … 6 = Saturday
  hoursPerDay: number; // usual ordinary hours a day
  startDay: number; // first day of the pay week, 0 = Sunday … 6 = Saturday
  lunchMins: number; // unpaid lunch taken off a day of 5 h or more
};

export const DEFAULT_WORK_WEEK: WorkWeek = { days: [1, 2, 3, 4, 5], hoursPerDay: 7.6, startDay: 4, lunchMins: 30 }; // Mon–Fri, 7.6 h, Thu–Wed, 30 min lunch

let ww: WorkWeek = DEFAULT_WORK_WEEK;

export function setWorkWeek(p?: Partial<WorkWeek>) {
  const days = (p?.days ?? DEFAULT_WORK_WEEK.days).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const hours = p?.hoursPerDay;
  const start = p?.startDay;
  const lunch = p?.lunchMins;
  ww = {
    days: [...new Set(days)].sort(),
    hoursPerDay: hours && hours > 0 && hours <= 16 ? hours : DEFAULT_WORK_WEEK.hoursPerDay,
    startDay: start !== undefined && Number.isInteger(start) && start >= 0 && start <= 6 ? start : DEFAULT_WORK_WEEK.startDay,
    lunchMins: lunch !== undefined && Number.isInteger(lunch) && lunch >= 0 && lunch <= 120 ? lunch : DEFAULT_WORK_WEEK.lunchMins,
  };
}

export const workWeek = () => ww;

/** Ordinary hours for a full week, in minutes (Mon–Fri at 7.6 h = 38 h). */
export const weekTargetMins = () => Math.round(ww.days.length * ww.hoursPerDay * 60);

export const isWorkDay = (weekday: number) => ww.days.includes(weekday);

/** Hours as people say them: 38, 37.5, 7.6. */
export const fmtHours = (mins: number) => `${Math.round((mins / 60) * 10) / 10}h`;
