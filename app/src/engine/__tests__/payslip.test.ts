import { checkPayslip, parseHours, toHours } from '../payslip';
import { WeekSummary } from '../week';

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
