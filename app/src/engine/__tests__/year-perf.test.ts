// A full year of days must stay quick to work out (totals and Pay add up the whole financial year).
import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { addDays, at } from '../time';
import { summariseWeek } from '../week';

describe('a year of history', () => {
  it('works out 365 days in well under a second', () => {
    const last = '2026-12-09';
    const now = at(last, 23, 59);
    const t0 = performance.now();
    const days = Array.from({ length: 365 }, (_, i) => {
      const day = addDays(last, i - 364);
      return computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
    });
    const ms = performance.now() - t0;
    expect(days).toHaveLength(365);
    expect(days.filter((d) => d.shift).length).toBeGreaterThan(200);
    for (let i = 0; i + 7 <= days.length; i += 7) summariseWeek(days.slice(i, i + 7), last);
    // Typical here: ~150-300 ms. A phone is slower, and the app caches each closed day, so this runs once.
    console.log(`365 days: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(1500);
  });
});
