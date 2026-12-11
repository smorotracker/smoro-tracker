// Weekly "Hours check": plain rules that point out anything odd in a pay week, in plain words.
// No AI and no server (codie, 10 Dec 2026). Display only: it never changes a time.
// Each finding is structured (kind, day, numbers) so a later version could have Apple's
// on-device model reword the summary. The rules stay the source of truth.
import { checkPayslip, PayslipCheck } from './payslip';
import { DAY_SHORT, fmtTime, weekday } from './time';
import { DayResult } from './types';
import type { WeekSummary } from './week';
import { breakMins, breaks, LONG_BREAK_MINS } from './breaks';

export const SHORT_DAY_MINS = 2 * 60; // under 2 h worked: maybe a missed start
export const LONG_DAY_MINS = 11 * 60; // over 11 h worked: worth a second look
export const NO_BREAK_MINS = 6 * 60; // over 6 h with no lunch taken

export type CheckKind = 'noClockOff' | 'estimated' | 'short' | 'long' | 'noBreak' | 'twoBreaks' | 'longBreak' | 'wholesaler' | 'payslip';

export type Finding = {
  kind: CheckKind;
  day?: string; // the day it's about, if any
  title: string; // "Tue: no clock off"
  detail: string; // one plain sentence
  fix?: 'openDay' | 'addLunch' | 'answerWholesaler' | 'backPay';
};

/** "7h 36m", like the rest of the app. */
const fmtMins = (m: number) => `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`;
const dayName = (day: string) => DAY_SHORT[weekday(day)];
const time = (t: number) => fmtTime(t).replace(/(am|pm)$/, ' $1'); // "2:02 pm", like the app

/** Everything worth a look in one pay week. Newest-first order inside each kind isn't needed: days run in order. */
export function hoursCheck(
  days: DayResult[],
  today: string,
  opts: { week?: WeekSummary | null; payslipHours?: number | null; wholesalerQuestions?: number } = {},
): { findings: Finding[]; daysChecked: number; payslip?: PayslipCheck } {
  const out: Finding[] = [];
  const past = days.filter((d) => d.day < today || (d.day === today && (d.status === 'finished' || d.status === 'closed')));
  let daysChecked = 0;

  for (const d of past) {
    const sh = d.shift;
    if (!sh || d.dayOff?.half === false) continue;
    daysChecked++;
    const name = dayName(d.day);

    if (sh.finishEstimated && sh.finish.source === 'you') {
      out.push({ kind: 'noClockOff', day: d.day, title: `${name}: no clock off`, detail: `You clocked on but never clocked off. Smoro guessed ${sh.finish.final !== null ? time(sh.finish.final) : 'a finish'}.`, fix: 'openDay' });
    } else if (sh.finishEstimated) {
      out.push({ kind: 'estimated', day: d.day, title: `${name}: finish is a guess`, detail: `Smoro didn't see you leave, so ${sh.finish.final !== null ? time(sh.finish.final) : 'the finish'} is its best guess.`, fix: 'openDay' });
    }

    if (d.paidMins > 0 && d.paidMins < SHORT_DAY_MINS && !d.dayOff) {
      out.push({ kind: 'short', day: d.day, title: `${name}: only ${fmtMins(d.paidMins)}`, detail: `Started ${time(sh.start.final)}. Missed the real start or finish?`, fix: 'openDay' });
    }
    if (d.paidMins > LONG_DAY_MINS) {
      out.push({ kind: 'long', day: d.day, title: `${name}: ${fmtMins(d.paidMins)}`, detail: 'A very long day. Check the start and finish are right.', fix: 'openDay' });
    }
    // Breaks (Profile › Breaks › Check my breaks).
    const bc = breaks();
    if (bc.check) {
      const known = d.breaks ?? [];
      if (d.paidMins > NO_BREAK_MINS && sh.lunchMins.final === 0 && !known.length && !bc.paid) {
        out.push({ kind: 'noBreak', day: d.day, title: `${name}: no break`, detail: `${fmtMins(d.paidMins)} with no break. Took one? Add ${bc.mins || 30} min.`, fix: 'addLunch' });
      }
      if (known.length >= 2) {
        out.push({ kind: 'twoBreaks', day: d.day, title: `${name}: ${known.length} breaks`, detail: `Breaks at ${known.map((b) => time(b.start)).join(' and ')}. All of them come off your hours. Right?`, fix: 'openDay' });
      }
      const long = known.find((b) => breakMins(b) > LONG_BREAK_MINS);
      if (long) {
        out.push({ kind: 'longBreak', day: d.day, title: `${name}: ${breakMins(long)} min break`, detail: `From ${time(long.start)} to ${time(long.end)}. Longer than usual: was some of it work?`, fix: 'openDay' });
      }
    }
  }

  const q = opts.wholesalerQuestions ?? 0;
  if (q > 0) {
    out.push({ kind: 'wholesaler', title: q === 1 ? '1 wholesaler question' : `${q} wholesaler questions`, detail: 'Answer so supply runs count as work.', fix: 'answerWholesaler' });
  }

  let payslip: PayslipCheck | undefined;
  if (opts.week && opts.payslipHours != null) {
    payslip = checkPayslip(opts.week, opts.payslipHours);
    if (payslip.status === 'short') {
      out.push({
        kind: 'payslip',
        title: `Payslip ${payslip.diffHours.toFixed(2)} h short`,
        detail: `Paid for ${payslip.payslipHours.toFixed(2)} h, Smoro counted ${payslip.smoroHours.toFixed(2)} h.${payslip.money > 0 ? ` About $${payslip.money.toFixed(2)}.` : ''}`,
        fix: 'backPay',
      });
    }
  }
  return { findings: out, daysChecked, payslip };
}
