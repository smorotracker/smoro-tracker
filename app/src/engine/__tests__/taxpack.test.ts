import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { taxPack, taxPackHtml, workKm } from '../taxpack';
import { addDays, at } from '../time';
import { DayResult } from '../types';
import { setOrdinaryRate as setRateForTest } from '../rates';

setRateForTest(17.97); // a sample rate: each person sets their own

const today = '2026-12-08';
const now = at(today, 23, 59);
const days: DayResult[] = Array.from({ length: 30 }, (_, i) => {
  const day = addDays('2026-11-09', i);
  return computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
});

describe('work km', () => {
  it('counts only driving between work places', () => {
    const d = days.find((x) => x.shift && x.rows.filter((r) => r.kind === 'transit').length >= 3)!;
    const km = workKm(d);
    expect(km).toBeGreaterThan(0);
    expect(km).toBeLessThan(200);
    // Drop all work-to-work legs: only home legs left, so nothing counts.
    const homeOnly = { ...d, rows: d.rows.filter((r, i) => r.kind !== 'transit' || d.rows[i - 1]?.kind === 'home' || d.rows[i + 1]?.kind === 'home') };
    expect(workKm(homeOnly)).toBeLessThan(km);
  });
  it('is zero on a day off', () => {
    expect(workKm({ ...days[0], shift: null })).toBe(0);
  });
});

describe('tax pack', () => {
  const p = taxPack(days, today);
  it('sums the financial year', () => {
    const worked = days.filter((d) => d.shift && d.day <= today);
    expect(p.days).toBe(worked.length);
    expect(p.hours).toBeCloseTo(worked.reduce((a, d) => a + d.paidMins / 60, 0));
    expect(p.fyStart).toBe('2026-07-01');
    expect(p.fyEnd).toBe('2027-06-30');
    expect(p.months.map((m) => m.label)).toEqual(['November 2026', 'December 2026']);
    expect(p.taxEstimate).toBeGreaterThanOrEqual(0);
    expect(p.taxEstimate).toBeLessThan(p.gross);
  });
  it('makes a page', () => {
    const html = taxPackHtml(p, 'Codie');
    expect(html).toContain('Tax time pack');
    expect(html).toContain('Financial year 2026–27');
    expect(html).toContain('November 2026');
  });
});
