import { bestPlan, Goal, goalInsights, hoursOfWork, Income, plans, simpleWeekly, taxTime, WeekNow, weeklyTakeHome, yearlyTax } from '../savings';

describe('free saver', () => {
  it('splits what is left over the weeks to the date', () => {
    expect(simpleWeekly({ id: 'g', name: 'Car', target: 2600, saved: 0, by: '2027-12-08', made: '2026-12-09' }, '2026-12-09')).toBe(50);
    expect(simpleWeekly({ id: 'g', name: 'Car', target: 2600, saved: 0, made: '2026-12-09' }, '2026-12-09')).toBeNull();
  });
});

describe('pro heads-ups', () => {
  const inc: Income = { grossWeekly: 700, overtimeWeekly: 40, weeksTracked: 20 };
  const normal: WeekNow = { paidMins: 38 * 60, overtimeMins: 0, overtimePay: 0, daysWorked: 5 };
  const g = (x: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Car', target: 5000, saved: 0, made: '2026-12-09', by: '2027-12-09', ...x });
  const ids = (goal: Goal, week: WeekNow, kind: 'steady' | 'percent' | 'overtime' = 'steady', today = '2026-12-09') => {
    const p = plans(goal, inc, today).find((y) => y.kind === kind)!;
    return goalInsights(goal, p, inc, week, 38 * 60, today).map((i) => i.id);
  };

  it('quiet on a normal week, on plan', () => {
    expect(ids(g(), normal)).toEqual([]);
  });
  it('points out overtime that could go to the goal', () => {
    expect(ids(g(), { ...normal, overtimeMins: 60, overtimePay: 27 })).toContain('ot');
  });
  it('flags a light week', () => {
    expect(ids(g(), { ...normal, paidMins: 25 * 60, daysWorked: 4 })).toContain('light');
  });
  it('warns when the plan misses the date', () => {
    expect(ids(g({ by: '2027-01-20' }), normal, 'overtime')).toContain('late');
  });
  it('warns when behind on deposits', () => {
    expect(ids(g({ made: '2026-10-01' }), normal, 'steady', '2026-12-09')).toContain('behind');
  });
  it('estimates tax for the year', () => {
    const t = taxTime(700 * 23, 23)!;
    expect(t.fullYear).toBeCloseTo(700 * 52);
    expect(t.tax).toBe(yearlyTax(700 * 52));
    expect(taxTime(0, 0)).toBeNull();
  });
});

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
