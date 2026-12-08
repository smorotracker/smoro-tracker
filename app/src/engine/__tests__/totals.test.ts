import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { addDays, at } from '../time';
import { addMonths, fyStart, monthGrid, monthStart, totals } from '../totals';

describe('financial year', () => {
  it('starts on 1 July', () => {
    expect(fyStart('2026-12-08')).toBe('2026-07-01');
    expect(fyStart('2027-03-01')).toBe('2026-07-01');
    expect(fyStart('2026-07-01')).toBe('2026-07-01');
    expect(fyStart('2026-06-30')).toBe('2025-07-01');
    expect(monthStart('2026-12-08')).toBe('2026-12-01');
  });
});

describe('totals', () => {
  const today = '2026-12-08';
  const days = Array.from({ length: 21 }, (_, i) => {
    const day = addDays('2026-11-18', i);
    const now = at(today, 12);
    const pings = [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)];
    return computeDay({ day, pings, places: demoPlaces, now });
  });

  it('adds month and year from worked days only', () => {
    const t = totals(days, today);
    const worked = days.filter((d) => d.shift);
    const dec = worked.filter((d) => d.day >= '2026-12-01');
    expect(t.year.days).toBe(worked.length);
    expect(t.month.days).toBe(dec.length);
    expect(t.month.mins).toBe(dec.reduce((a, d) => a + d.paidMins, 0));
    expect(t.year.mins).toBeGreaterThan(t.month.mins);
  });

  it('averages a week from the first tracked day', () => {
    const t = totals(days, today);
    expect(t.weeklyAvgMins).toBeGreaterThan(25 * 60);
    expect(t.weeklyAvgMins).toBeLessThan(50 * 60);
  });
});

describe('month grid', () => {
  it('lays December 2026 out Monday first', () => {
    const g = monthGrid('2026-12');
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((r) => r.length === 7)).toBe(true);
  });
  it('handles a month starting on Monday and leap Feb', () => {
    expect(monthGrid('2027-02')[0][0]).toBe('2027-02-01');
    expect(monthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29);
  });
  it('steps months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-07', -13)).toBe('2025-06');
  });
});
