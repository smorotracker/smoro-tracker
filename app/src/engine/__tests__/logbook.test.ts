import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { logbook, logbookEnd, logbookHtml, tripsOf } from '../logbook';
import { workKm } from '../taxpack';
import { addDays, at } from '../time';
import { DayResult } from '../types';

const today = '2026-12-08';
const now = at(today, 23, 59);
const start = '2026-11-09';
const days: DayResult[] = Array.from({ length: 30 }, (_, i) => {
  const day = addDays(start, i);
  return computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
});

describe('car logbook', () => {
  const b = logbook(days, { startDay: start, startOdo: 80_000 }, today);

  it('runs 12 weeks from the start day', () => {
    expect(logbookEnd(start)).toBe('2027-01-31');
    expect(b.complete).toBe(false);
    expect(b.weeksDone).toBe(4);
  });
  it('lists only work trips, with the same km as the tax pack', () => {
    const fromTax = days.filter((d) => d.day <= today).reduce((a, d) => a + workKm(d), 0);
    expect(b.workKm).toBeCloseTo(fromTax, 6);
    expect(b.trips.length).toBeGreaterThan(0);
    expect(b.trips.every((t) => t.work && t.km >= 0)).toBe(true);
    // every day has private legs too (home to first job), so tracked km is more than work km
    expect(b.trackedKm).toBeGreaterThan(b.workKm);
  });
  it('works out odometer readings that only go up', () => {
    let last = 80_000;
    for (const t of b.trips) {
      expect(t.odoStart).toBeGreaterThanOrEqual(last);
      expect(t.odoEnd).toBeCloseTo(t.odoStart + t.km, 6);
      last = t.odoEnd;
    }
    expect(b.endOdoTyped).toBe(false);
    expect(b.endOdo).toBeCloseTo(80_000 + b.trackedKm, 6);
  });
  it('uses the real end reading for work use when typed', () => {
    const typed = logbook(days, { startDay: start, startOdo: 80_000, endOdo: 80_000 + Math.round(b.workKm * 4) }, today);
    expect(typed.endOdoTyped).toBe(true);
    expect(typed.workPct!).toBeCloseTo((b.workKm / Math.round(b.workKm * 4)) * 100, 3);
  });
  it('home to the first job is never a work trip', () => {
    const d = days.find((x) => x.shift)!;
    const first = tripsOf(d).find((t) => t.from === 'Home');
    if (first) expect(first.work).toBe(false);
  });
  it('makes a printable page', () => {
    const html = logbookHtml(b, { car: 'HiLux <2.8>', rego: 'ABC123' }, 'Codie');
    expect(html).toContain('Car logbook');
    expect(html).toContain('HiLux &lt;2.8&gt;');
    expect(html).toContain('≈');
    expect(html).toContain('Odo start');
  });
});
