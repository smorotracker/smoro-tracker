jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { planClock } from '../intents';

const T = Date.parse('2026-12-10T06:02:00+10:00');

describe('Siri clock on and off', () => {
  it('clock on saves the time Siri heard it and keeps the shift open', () => {
    const n = planClock({}, { action: 'on', at: T }, false, null, T + 60_000)!;
    expect(n.start?.value).toBe(T);
    expect(n.open).toEqual({ at: T });
  });
  it('a second clock on does not move the start', () => {
    const o = planClock({}, { action: 'on', at: T }, false, null, T)!;
    expect(planClock(o, { action: 'on', at: T + 3600_000 }, true, null, T)).toBeNull();
  });
  it('clock off finishes the hand shift', () => {
    const o = planClock({}, { action: 'on', at: T }, false, null, T)!;
    const n = planClock(o, { action: 'off', at: T + 8 * 3600_000 }, true, null, T + 9 * 3600_000)!;
    expect(n.finish?.value).toBe(T + 8 * 3600_000);
    expect(n.open).toBeUndefined();
  });
  it('clock off on a GPS day sets the finish and keeps the auto time for Fix times', () => {
    const n = planClock({}, { action: 'off', at: T + 8 * 3600_000 }, true, T + 7 * 3600_000, T)!;
    expect(n.finish).toMatchObject({ value: T + 8 * 3600_000, autoAtEdit: T + 7 * 3600_000 });
  });
  it('clock off with no shift is skipped', () => {
    expect(planClock({}, { action: 'off', at: T }, false, null, T)).toBeNull();
  });
  it('clock off before the clock on time is skipped', () => {
    const o = planClock({}, { action: 'on', at: T }, false, null, T)!;
    expect(planClock(o, { action: 'off', at: T - 60_000 }, true, null, T)).toBeNull();
  });
});
