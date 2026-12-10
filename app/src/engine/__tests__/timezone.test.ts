import { addDays, at, dayEnd, dayKey, dayStart, fmtTime, minuteOfDay, setTimeZone, timeZone, weekday } from '../time';

afterEach(() => setTimeZone(undefined));

describe('time zones', () => {
  it('defaults to Brisbane, UTC+10 all year', () => {
    expect(timeZone()).toBe('Australia/Brisbane');
    expect(at('2026-01-15', 7)).toBe(Date.parse('2026-01-15T07:00:00+10:00'));
    expect(at('2026-07-15', 7)).toBe(Date.parse('2026-07-15T07:00:00+10:00'));
  });
  it('ignores zones outside Australia', () => {
    setTimeZone('Europe/London');
    expect(timeZone()).toBe('Australia/Brisbane');
  });
  it('Sydney: summer is UTC+11, winter UTC+10', () => {
    setTimeZone('Australia/Sydney');
    expect(at('2026-01-15', 7)).toBe(Date.parse('2026-01-15T07:00:00+11:00'));
    expect(at('2026-07-15', 7)).toBe(Date.parse('2026-07-15T07:00:00+10:00'));
    expect(fmtTime(Date.parse('2026-12-10T06:30:00+11:00'))).toBe('6:30am');
    expect(dayKey(Date.parse('2026-12-10T23:30:00+11:00'))).toBe('2026-12-10');
  });
  it('the day the clocks go forward is 23 hours, and back is 25', () => {
    setTimeZone('Australia/Sydney');
    expect((dayEnd('2026-10-04') - dayStart('2026-10-04')) / 3600_000).toBe(23);
    expect((dayEnd('2026-04-05') - dayStart('2026-04-05')) / 3600_000).toBe(25);
    expect(addDays('2026-04-04', 1)).toBe('2026-04-05');
    expect(addDays('2026-04-05', 1)).toBe('2026-04-06');
    expect(dayKey(dayEnd('2026-04-05') - 1)).toBe('2026-04-05');
    expect(minuteOfDay(at('2026-10-04', 7))).toBe(7 * 60);
  });
  it('Adelaide is half an hour off', () => {
    setTimeZone('Australia/Adelaide');
    expect(at('2026-07-15', 7)).toBe(Date.parse('2026-07-15T07:00:00+09:30'));
    expect(at('2026-12-15', 7)).toBe(Date.parse('2026-12-15T07:00:00+10:30'));
  });
  it('weekdays come from the date alone', () => {
    setTimeZone('Australia/Perth');
    expect(weekday('2026-12-10')).toBe(4);
  });
});

import { computeDay } from '../day';
import { demoPings, demoPlaces } from '../demo';

describe('a full day in Melbourne', () => {
  it('works out a normal shift on the day the clocks go back', () => {
    setTimeZone('Australia/Melbourne');
    const day = '2027-04-05'; // Monday after daylight saving ends (Sun 4 Apr)
    const now = at(day, 23, 59);
    const r = computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
    expect(r.shift).not.toBeNull();
    expect(minuteOfDay(r.shift!.start.final)).toBeGreaterThanOrEqual(5 * 60);
    expect(minuteOfDay(r.shift!.start.final)).toBeLessThan(10 * 60);
    expect(r.paidMins).toBeGreaterThan(5 * 60);
  });
});
