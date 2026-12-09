import { pay } from './day';
import { RULES } from './rules';
import { addDays, DAY_SHORT, TZ_OFFSET_MS, dateNum, fmtDayShort, fmtMins, fmtTime, MONTH_SHORT, monthIdx, weekday } from './time';
import { DayResult } from './types';

// One pay week (Thu–Wed) added up. Display only: never changes a day's times.

/** Full week of ordinary hours: 5 days of the overtime threshold (38h). */
export const WEEK_TARGET_MINS = RULES.overtimeAfterMins * 5;

export type WeekDay = {
  day: string;
  label: string; // "Thu"
  mins: number; // paid minutes (0 for a day not worked or still to come)
  future: boolean;
  today: boolean;
  needsCheck: boolean;
  off?: string; // day off note or public holiday
};

export type WeekSummary = {
  start: string;
  days: WeekDay[];
  paidMins: number;
  overtimeMins: number;
  pay: number;
  daysWorked: number;
  needsCheck: number; // days that say "Needs verifying"
  targetMins: number;
  leftMins: number; // ordinary hours still to go this week
};

export function summariseWeek(days: DayResult[], today: string): WeekSummary {
  const out: WeekDay[] = days.map((d) => {
    const future = d.day > today;
    const worked = !!d.shift && !future;
    return {
      day: d.day,
      label: DAY_SHORT[weekday(d.day)],
      mins: worked ? d.paidMins : 0,
      future,
      today: d.day === today,
      needsCheck: worked && !!d.shift?.finishEstimated,
      off: d.dayOff?.note ?? (d.shift ? undefined : d.holiday),
    };
  });
  const worked = days.filter((d) => d.shift && d.day <= today);
  const paidMins = worked.reduce((a, d) => a + d.paidMins, 0);
  return {
    start: days[0]?.day ?? today,
    days: out,
    paidMins,
    overtimeMins: worked.reduce((a, d) => a + d.overtimeMins, 0),
    pay: worked.reduce((a, d) => a + pay(d.paidMins).pay, 0),
    daysWorked: worked.length,
    needsCheck: out.filter((d) => d.needsCheck).length,
    targetMins: WEEK_TARGET_MINS,
    leftMins: Math.max(0, WEEK_TARGET_MINS - paidMins),
  };
}

const pad = (s: string, n: number) => (s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length));

/** Plain-text timesheet for one pay week, to send to a boss or paste in notes. */
export function timesheetText(days: DayResult[], today: string): string {
  const w = summariseWeek(days, today);
  const end = addDays(w.start, 6);
  const year = end.slice(0, 4);
  const lines = [`Timesheet ${fmtDayShort(w.start)} – ${fmtDayShort(end)} ${year}`, ''];
  for (const d of days) {
    if (d.day > today) continue;
    const name = `${DAY_SHORT[weekday(d.day)]} ${dateNum(d.day)} ${MONTH_SHORT[monthIdx(d.day)]}`;
    const sh = d.shift;
    if (!sh) {
      const why = d.dayOff?.note ?? d.holiday;
      if (why) lines.push(`${pad(name, 11)}${why}`);
      continue;
    }
    const fin = sh.finish.final === null ? 'now' : fmtTime(sh.finish.final);
    const lunch = sh.lunchMins.final ? `lunch ${sh.lunchMins.final}m` : 'no lunch';
    const flag = sh.finishEstimated ? '  (finish estimated)' : '';
    const half = d.dayOff ? `  (${d.dayOff.note}, half day)` : '';
    lines.push(`${pad(name, 11)}${pad(`${fmtTime(sh.start.final)} – ${fin}`, 18)}${pad(lunch, 9)}${fmtMins(d.paidMins)}${flag}${half}`);
    if (d.note) lines.push(`${' '.repeat(11)}${d.note.replace(/\s+/g, ' ')}`);
  }
  lines.push('');
  lines.push(`Total ${fmtMins(w.paidMins)} over ${w.daysWorked} day${w.daysWorked === 1 ? '' : 's'}`);
  if (w.overtimeMins > 0) lines.push(`Overtime ${fmtMins(w.overtimeMins)}`);
  lines.push(`Pay estimate $${w.pay.toFixed(2)} before tax`);
  lines.push('', 'Made by Smoro');
  return lines.join('\n');
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Every worked or off day as CSV rows, for a spreadsheet. Times are 24-hour, hours are decimal.
 *  The last columns keep what the phone tracked, so edits stay visible (like Fair Work's Record My Hours). */
export function daysCsv(days: DayResult[]): string {
  const hhmm = (t: number | null) => (t === null ? '' : new Date(t + TZ_OFFSET_MS).toISOString().slice(11, 16));
  const rows = [['Date', 'Day', 'Start', 'Finish', 'Lunch (min)', 'Hours', 'Overtime hours', 'Finish estimated', 'Day off', 'Note', 'Tracked start', 'Tracked finish', 'Edited']];
  for (const d of days) {
    const sh = d.shift;
    if (!sh && !d.dayOff) continue;
    rows.push([
      d.day,
      DAY_SHORT[weekday(d.day)],
      sh ? hhmm(sh.start.final) : '',
      sh ? hhmm(sh.finish.final) : '',
      sh ? String(sh.lunchMins.final) : '',
      sh ? (d.paidMins / 60).toFixed(2) : '0.00',
      sh ? (d.overtimeMins / 60).toFixed(2) : '0.00',
      sh?.finishEstimated ? 'yes' : '',
      d.dayOff ? `${d.dayOff.note}${d.dayOff.half ? ' (half)' : ''}` : '',
      d.note ?? '',
      sh ? hhmm(sh.start.auto) : '',
      sh ? hhmm(sh.finish.auto) : '',
      sh && (sh.start.source === 'codie' || sh.finish.source === 'codie' || sh.lunchMins.source === 'codie') ? 'yes' : '',
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}
