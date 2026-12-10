import { rates } from './rates';
import { addDays, DAY_SHORT, dateNum, fmtDayShort, fmtTime, MONTH_SHORT, monthIdx, weekday } from './time';
import { DayResult } from './types';
import { WeekSummary } from './week';

/** A polite back-pay request to send the boss, with each day's times as proof. */
export function backPayMessage(days: DayResult[], weekStart: string, c: { payslipHours: number; smoroHours: number; diffHours: number; money: number }): string {
  const end = addDays(weekStart, 6);
  const lines = [
    'Hi,',
    '',
    `I've checked my hours for the pay week ${fmtDayShort(weekStart)} – ${fmtDayShort(end)} ${end.slice(0, 4)}.`,
    `My payslip shows ${c.payslipHours.toFixed(2)} hours, but my records show ${c.smoroHours.toFixed(2)} hours:`,
    '',
  ];
  for (const d of days) {
    const sh = d.shift;
    if (!sh) continue;
    const fin = sh.finish.final === null ? '?' : fmtTime(sh.finish.final);
    const lunch = sh.lunchMins.final ? `, ${sh.lunchMins.final} min lunch` : '';
    lines.push(`${DAY_SHORT[weekday(d.day)]} ${dateNum(d.day)} ${MONTH_SHORT[monthIdx(d.day)]}: ${fmtTime(sh.start.final)} – ${fin}${lunch} = ${(d.paidMins / 60).toFixed(2)} h`);
  }
  lines.push(
    '',
    `That's ${c.diffHours.toFixed(2)} hours short${c.money > 0 ? `, about $${c.money.toFixed(2)} before tax` : ''}.`,
    'Could you please check it and fix it in the next pay?',
    '',
    'Thanks',
  );
  return lines.join('\n');
}

// Payslip check: compare the hours on a payslip with what Smoro counted for that pay week.
// An estimate to start a conversation with the boss, not a legal answer.

export const PAYSLIP_SLACK_MINS = 15; // within a quarter hour counts as a match

export type PayslipCheck = {
  smoroHours: number; // decimal hours, like a payslip shows
  payslipHours: number;
  diffHours: number; // + = Smoro counted more than you were paid for
  status: 'match' | 'short' | 'over';
  money: number; // rough value of the gap at the ordinary rate (always >= 0)
};

/** Payslips show decimal hours (37.5), so we compare in those. */
export const toHours = (mins: number) => Math.round((mins / 60) * 100) / 100;

/** Read "38", "37.5", "37,5" or "37h 30m". Null if it doesn't look like hours. */
export function parseHours(text: string): number | null {
  const t = text.trim().toLowerCase();
  const hm = t.match(/^(\d{1,3})\s*h(?:\s*(\d{1,2})\s*m?)?$/);
  if (hm) return Number(hm[1]) + (hm[2] ? Number(hm[2]) / 60 : 0);
  const n = Number(t.replace(',', '.'));
  if (!t || !isFinite(n) || n < 0 || n > 168) return null;
  return n;
}

export function checkPayslip(w: WeekSummary, payslipHours: number): PayslipCheck {
  const smoroHours = toHours(w.paidMins);
  const diffHours = Math.round((smoroHours - payslipHours) * 100) / 100;
  const slack = PAYSLIP_SLACK_MINS / 60;
  const status = Math.abs(diffHours) <= slack ? 'match' : diffHours > 0 ? 'short' : 'over';
  return { smoroHours, payslipHours, diffHours, status, money: Math.abs(diffHours) * (rates().ordinary ?? 0) };
}
