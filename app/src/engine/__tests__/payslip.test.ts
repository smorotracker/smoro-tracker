import { backPayMessage, checkPayslip, parseHours, toHours } from '../payslip';
import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { addDays, at } from '../time';
import { WeekSummary } from '../week';
import { setOrdinaryRate as setRateForTest } from '../rates';

setRateForTest(17.97); // a sample rate: each person sets their own

const week = (paidMins: number) => ({ paidMins } as WeekSummary);

describe('payslip check', () => {
  it('reads hours the way people type them', () => {
    expect(parseHours('38')).toBe(38);
    expect(parseHours('37.5')).toBe(37.5);
    expect(parseHours('37,5')).toBe(37.5);
    expect(parseHours('37h 30m')).toBe(37.5);
    expect(parseHours('37h')).toBe(37);
    expect(parseHours('')).toBeNull();
    expect(parseHours('abc')).toBeNull();
    expect(parseHours('500')).toBeNull();
  });

  it('calls a quarter hour either way a match', () => {
    expect(checkPayslip(week(38 * 60 + 10), 38).status).toBe('match');
    expect(checkPayslip(week(38 * 60 - 15), 38).status).toBe('match');
  });

  it('flags when the payslip is short', () => {
    const c = checkPayslip(week(38 * 60 + 12), 36);
    expect(c.status).toBe('short');
    expect(c.smoroHours).toBe(38.2);
    expect(c.diffHours).toBe(2.2);
    expect(c.money).toBeCloseTo(2.2 * 17.97);
  });

  it('flags when the payslip has more than Smoro counted', () => {
    expect(checkPayslip(week(30 * 60), 38).status).toBe('over');
  });

  it('rounds to payslip-style decimals', () => {
    expect(toHours(27 * 60 + 33)).toBe(27.55);
  });
});

describe('back-pay request', () => {
  it('lists each worked day and the gap', () => {
    const now = at('2026-12-08', 23, 59);
    const days = Array.from({ length: 6 }, (_, i) => {
      const day = addDays('2026-12-03', i);
      return computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
    });
    const msg = backPayMessage(days, '2026-12-03', { payslipHours: 26, smoroHours: 27.55, diffHours: 1.55, money: 27.85 });
    expect(msg).toContain('pay week 3 Dec – 9 Dec 2026');
    expect(msg).toContain('My payslip shows 26.00 hours, but my records show 27.55 hours');
    expect(msg).toMatch(/Mon 7 Dec: \d+:\d\d[ap]m – \d+:\d\d[ap]m, 30 min lunch = \d+\.\d\d h/);
    expect(msg).toContain("That's 1.55 hours short, about $27.85 before tax.");
    expect(msg).not.toContain('Sat 5 Dec');
  });
});
