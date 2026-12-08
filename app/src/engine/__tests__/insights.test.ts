import { fullDayAt } from '../insights';
import { at } from '../time';
import { Shift } from '../types';

const shift = (startH: number, startM: number, lunch?: number): Shift => {
  const start = at('2026-12-08', startH, startM);
  return {
    start: { auto: start, final: start, source: 'auto' },
    finish: { auto: null, final: null, source: 'auto' },
    lunchMins: lunch === undefined ? { auto: 0, final: 0, source: 'auto' } : { auto: 30, final: lunch, source: 'codie' },
    finishEstimated: false,
  };
};

describe('full day at', () => {
  it('is start + 7h 36m + 30m lunch', () => {
    expect(fullDayAt(shift(6, 15))).toBe(at('2026-12-08', 14, 21));
  });
  it('uses an edited lunch', () => {
    expect(fullDayAt(shift(6, 0, 0))).toBe(at('2026-12-08', 13, 36));
  });
});
