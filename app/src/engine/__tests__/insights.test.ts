import { fullDayAt, shiftAlert } from '../insights';
import { at } from '../time';
import { DayResult, Shift } from '../types';

const shift = (startH: number, startM: number, lunch?: number): Shift => {
  const start = at('2026-12-08', startH, startM);
  return {
    start: { auto: start, final: start, source: 'auto' },
    finish: { auto: null, final: null, source: 'auto' },
    lunchMins: lunch === undefined ? { auto: 0, final: 0, source: 'auto' } : { auto: 30, final: lunch, source: 'you' },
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

describe('shift alerts', () => {
  const base = (status: DayResult['status'], finishH?: number): DayResult => {
    const sh = shift(6, 15);
    if (finishH !== undefined) {
      const f = at('2026-12-08', finishH, 14);
      sh.finish = { auto: f, final: f, source: 'auto' };
    }
    return { day: '2026-12-08', status, rows: [], path: [], shift: sh, paidMins: 449, ordinaryMins: 449, overtimeMins: 0, pay: 0, closeable: false, askEarlyHome: false, skipped: [], breaks: [], breakAsks: [] };
  };

  it('says on once, while the day is going', () => {
    expect(shiftAlert(base('open'), {})?.title).toBe('On since 6:15am');
    expect(shiftAlert(base('open'), { on: true })).toBeNull();
  });

  it('says off once the day is finished, even if on was never sent', () => {
    const a = shiftAlert(base('finished', 14), {});
    expect(a?.kind).toBe('off');
    expect(a?.title).toBe('Off at 2:14pm · 7h 29m today');
    expect(shiftAlert(base('closed', 14), { off: true })).toBeNull();
  });

  it('stays quiet on a day off or with no shift', () => {
    expect(shiftAlert({ ...base('open'), dayOff: { note: 'Sick', half: false, at: 0 } }, {})).toBeNull();
    expect(shiftAlert({ ...base('none'), shift: null }, {})).toBeNull();
  });
});
