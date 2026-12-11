import { hoursCheck } from '../hoursCheck';
import { at } from '../time';
import { DayResult } from '../types';
import { summariseWeek } from '../week';

const f = <T,>(v: T, source: 'auto' | 'you' = 'auto') => ({ auto: v, final: v, source });

function day(d: string, o: { start?: string; finish?: string | null; paid?: number; lunch?: number; est?: boolean; handOpen?: boolean } = {}): DayResult {
  const [sh, sm] = (o.start ?? '06:00').split(':').map(Number);
  const fin = o.finish === undefined ? '14:06' : o.finish;
  const finishT = fin === null ? null : at(d, Number(fin.split(':')[0]), Number(fin.split(':')[1]));
  const paid = o.paid ?? 456;
  return {
    day: d, status: 'closed', rows: [], path: [],
    shift: o.paid === 0 ? null : { start: f(at(d, sh, sm)), finish: f(finishT, o.handOpen ? 'you' : 'auto'), lunchMins: f(o.lunch ?? 30), finishEstimated: !!o.est },
    paidMins: o.paid === 0 ? 0 : paid, ordinaryMins: paid, overtimeMins: 0, pay: 0, closeable: true, askEarlyHome: false, skipped: [], breaks: [], breakAsks: [],
  } as DayResult;
}
// Pay week Thu 3 Dec – Wed 9 Dec 2026, checked on Thu 10 Dec.
const TODAY = '2026-12-10';
const normal = ['2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09'].map((d) => day(d));
const weekend = ['2026-12-05', '2026-12-06'].map((d) => day(d, { paid: 0 }));

describe('Hours check', () => {
  it('a normal week has nothing to look at', () => {
    const r = hoursCheck([...normal, ...weekend], TODAY);
    expect(r.findings).toEqual([]);
    expect(r.daysChecked).toBe(5);
  });

  it('flags a missed clock off and a guessed finish, each with a fix', () => {
    const r = hoursCheck([day('2026-12-08', { est: true, handOpen: true }), day('2026-12-09', { est: true })], TODAY);
    expect(r.findings.map((x) => [x.kind, x.title, x.fix])).toEqual([
      ['noClockOff', 'Tue: no clock off', 'openDay'],
      ['estimated', 'Wed: finish is a guess', 'openDay'],
    ]);
  });

  it('flags very short and very long days', () => {
    const r = hoursCheck([day('2026-12-07', { paid: 75 }), day('2026-12-08', { paid: 12 * 60, lunch: 30 })], TODAY);
    expect(r.findings.map((x) => x.title)).toEqual(['Mon: only 1h 15m', 'Tue: 12h 0m']);
  });

  it('flags a long day with no break and offers to add lunch', () => {
    const r = hoursCheck([day('2026-12-08', { paid: 8 * 60, lunch: 0 })], TODAY);
    expect(r.findings[0]).toMatchObject({ kind: 'noBreak', fix: 'addLunch' });
  });

  it('counts unanswered wholesaler questions', () => {
    const r = hoursCheck(normal, TODAY, { wholesalerQuestions: 2 });
    expect(r.findings[0]).toMatchObject({ kind: 'wholesaler', title: '2 wholesaler questions' });
  });

  it('flags a payslip lower than the tracked hours, not a matching one', () => {
    const days = [...normal, ...weekend].sort((a, b) => a.day.localeCompare(b.day));
    const week = summariseWeek(days, TODAY);
    expect(hoursCheck(days, TODAY, { week, payslipHours: 36 }).findings[0]).toMatchObject({ kind: 'payslip', fix: 'backPay' });
    expect(hoursCheck(days, TODAY, { week, payslipHours: 38 }).findings).toEqual([]);
  });

  it("leaves today alone until the day is done", () => {
    const r = hoursCheck([{ ...day(TODAY, { paid: 30 }), status: 'open' }], TODAY);
    expect(r.findings).toEqual([]);
  });
});
