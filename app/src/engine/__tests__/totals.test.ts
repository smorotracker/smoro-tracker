import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { addDays, at } from '../time';
import { fyStart, monthStart, totals } from '../totals';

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
