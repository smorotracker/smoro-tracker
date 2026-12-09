import { taxTime, weeklyTakeHome, yearlyTax } from '../tax';

describe('tax estimate', () => {
  it('is zero under the tax-free threshold', () => {
    expect(yearlyTax(18_000)).toBe(0);
  });
  it('matches a hand-worked apprentice wage', () => {
    // 36,400: (36,400-18,200)*15% = 2,730, less 700 offset = 2,030, plus Medicare 2% = 728
    expect(yearlyTax(36_400)).toBe(2030 + 728);
  });
  it('rises with income and stays below half', () => {
    expect(yearlyTax(80_000)).toBeGreaterThan(yearlyTax(50_000));
    expect(yearlyTax(200_000)).toBeLessThan(100_000);
  });
  it('take-home is less than gross but positive', () => {
    const t = weeklyTakeHome(700);
    expect(t).toBeLessThan(700);
    expect(t).toBeGreaterThan(600);
  });
});

describe('tax time', () => {
  it('estimates tax for the year', () => {
    const t = taxTime(700 * 23, 23)!;
    expect(t.fullYear).toBeCloseTo(700 * 52);
    expect(t.tax).toBe(yearlyTax(700 * 52));
    expect(taxTime(0, 0)).toBeNull();
  });
});
