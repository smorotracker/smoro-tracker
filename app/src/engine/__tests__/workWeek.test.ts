import { payWeekStart } from '../time';
import { DEFAULT_WORK_WEEK, setWorkWeek, weekTargetMins, workWeek } from '../workWeek';

afterEach(() => setWorkWeek(undefined));

describe('work week', () => {
  it('defaults to Mon–Fri, 7.6 h, Thu–Wed pay week (38 h)', () => {
    expect(workWeek()).toEqual(DEFAULT_WORK_WEEK);
    expect(weekTargetMins()).toBe(38 * 60);
    expect(payWeekStart('2026-12-09')).toBe('2026-12-03'); // Wed -> previous Thu
  });

  it('follows the days and hours you set', () => {
    setWorkWeek({ days: [1, 2, 3, 4], hoursPerDay: 10 }); // four 10s
    expect(weekTargetMins()).toBe(40 * 60);
    setWorkWeek({ days: [1, 2, 3, 4, 5, 6], hoursPerDay: 8 });
    expect(weekTargetMins()).toBe(48 * 60);
  });

  it('moves the pay week start', () => {
    setWorkWeek({ startDay: 1 }); // Monday
    expect(payWeekStart('2026-12-09')).toBe('2026-12-07');
    expect(payWeekStart('2026-12-07')).toBe('2026-12-07');
  });

  it('ignores nonsense', () => {
    setWorkWeek({ days: [9, -1, 2, 2], hoursPerDay: 99, startDay: 8 });
    expect(workWeek()).toEqual({ days: [2], hoursPerDay: 7.6, startDay: 4, lunchMins: 30 });
  });
});
