import { pay } from './day';
import { daysBetween } from './time';
import { DayResult } from './types';

// Longer totals: this month and the Australian financial year (1 Jul – 30 Jun). Display only.

export type Total = { mins: number; days: number; pay: number; overtimeMins: number };

/** 1 July that starts the financial year holding `day`. */
export function fyStart(day: string): string {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  return `${m >= 7 ? y : y - 1}-07-01`;
}

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

function add(days: DayResult[]): Total {
  return days.reduce<Total>(
    (t, d) => ({ mins: t.mins + d.paidMins, days: t.days + 1, pay: t.pay + pay(d.paidMins).pay, overtimeMins: t.overtimeMins + d.overtimeMins }),
    { mins: 0, days: 0, pay: 0, overtimeMins: 0 },
  );
}

export function totals(days: DayResult[], today: string) {
  const worked = days.filter((d) => d.shift && d.day <= today);
  const fy = fyStart(today);
  const month = monthStart(today);
  const yearDays = worked.filter((d) => d.day >= fy);
  const weeks = Math.max(1, (daysBetween(fy, today) + 1) / 7);
  const year = add(yearDays);
  return {
    month: add(worked.filter((d) => d.day >= month)),
    year,
    fyStart: fy,
    // Average over the weeks since tracking started, not since 1 July, so a late start doesn't drag it down.
    weeklyAvgMins: yearDays.length ? year.mins / Math.max(1, Math.min(weeks, (daysBetween(yearDays[0].day, today) + 1) / 7)) : 0,
  };
}
