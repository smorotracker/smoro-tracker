import { rates } from './rates';
import { dayPay } from './day';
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
    (t, d) => ({ mins: t.mins + d.paidMins, days: t.days + 1, pay: t.pay + dayPay(d).pay, overtimeMins: t.overtimeMins + d.overtimeMins }),
    { mins: 0, days: 0, pay: 0, overtimeMins: 0 },
  );
}

export function totals(days: DayResult[], today: string) {
  const worked = days.filter((d) => d.shift && d.day <= today);
  const fy = fyStart(today);
  const month = monthStart(today);
  const yearDays = worked.filter((d) => d.day >= fy);
  const year = add(yearDays);
  // Average over the weeks since tracking started, not since 1 July, so a late start doesn't drag it down.
  const weeksTracked = yearDays.length ? Math.max(1, (daysBetween(yearDays[0].day, today) + 1) / 7) : 0;
  const per = (n: number) => (weeksTracked ? n / weeksTracked : 0);
  return {
    month: add(worked.filter((d) => d.day >= month)),
    year,
    fyStart: fy,
    weeksTracked,
    weeklyAvgMins: per(year.mins),
    weeklyAvgPay: per(year.pay),
    weeklyAvgOvertimePay: per((year.overtimeMins / 60) * (rates().overtime ?? 0)),
  };
}

/** Calendar rows for a month, Monday first. Blank cells are null. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Mon = 0
  const cells: (string | null)[] = [...Array(lead).fill(null)];
  for (let d = 1; d <= len; d++) cells.push(`${first.slice(0, 8)}${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** "2026-12" plus n months. */
export function addMonths(month: string, n: number): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + n;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, '0')}`;
}
