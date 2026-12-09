import { bestPlan, Goal, hoursOfWork, Income, plans, weeklyTakeHome, yearlyTax } from '../savings';

const TODAY = '2026-12-09';
const goal = (g: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Car', target: 5000, saved: 0, made: TODAY, ...g });
const inc: Income = { grossWeekly: 700, overtimeWeekly: 40, weeksTracked: 20 };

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

describe('savings plans', () => {
  it('with a date, steady plan spreads what is left over the weeks', () => {
    const p = plans(goal({ by: '2027-06-09', saved: 1000 }), inc, TODAY);
    const steady = p.find((x) => x.kind === 'steady')!;
    expect(steady.weekly).toBe(Math.ceil(4000 / (182 / 7)));
    expect(steady.meetsDate).toBe(true);
  });

  it('says when a plan is too slow for the date', () => {
    const p = plans(goal({ by: '2027-01-09' }), inc, TODAY);
    expect(p.find((x) => x.kind === 'overtime')!.meetsDate).toBe(false);
  });

  it('suggests the cheapest plan that still makes the date', () => {
    const p = plans(goal({ by: '2028-12-09', target: 3000 }), inc, TODAY);
    const best = bestPlan(p);
    expect(best.meetsDate).toBe(true);
    for (const x of p.filter((y) => y.meetsDate && y.share <= 0.5)) expect(best.weekly).toBeLessThanOrEqual(x.weekly);
  });

  it('without a date, suggests steady saving', () => {
    expect(bestPlan(plans(goal(), inc, TODAY)).kind).toBe('steady');
  });

  it('a reached goal needs no more weeks', () => {
    const p = plans(goal({ saved: 5000 }), inc, TODAY);
    expect(p.every((x) => x.weeks === 0)).toBe(true);
  });

  it('turns money into hours of work', () => {
    const h = hoursOfWork(100, inc, 38 * 60);
    expect(h).toBeGreaterThan(100 / (700 / 38)); // after tax, so more hours than gross rate says
    expect(h).toBeLessThan(8);
  });
});
