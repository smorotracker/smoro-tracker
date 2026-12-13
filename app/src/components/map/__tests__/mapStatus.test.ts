import { statusLine } from '../statusLine';
import type { DayResult } from '../../../engine/types';

jest.mock('expo-notifications', () => ({}));
jest.mock('expo-location/next', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const base = { rows: [], path: [], shift: null, paidMins: 0, breaks: [], breakAsks: [] } as unknown as DayResult;
const shift = { start: { final: 1000 }, finish: { final: null } };

describe('map status pill', () => {
  it('no shift: not at work yet', () => {
    expect(statusLine({ ...base, status: 'none' } as DayResult, 0)).toEqual({ title: 'Not at work yet', small: '' });
  });
  it('at a job: its name and how long', () => {
    const r = { ...base, status: 'working', shift, rows: [{ id: 'a', kind: 'job', label: '2nd job', arrive: 0, minutes: 0 }] } as unknown as DayResult;
    expect(statusLine(r, 75 * 60000)).toEqual({ title: '2nd job', small: '1h 15m' });
  });
  it('driving: in transit', () => {
    const r = { ...base, status: 'working', shift, rows: [{ id: 'a', kind: 'job', label: '1st job', arrive: 0, leave: 60000, minutes: 1 }] } as unknown as DayResult;
    expect(statusLine(r, 11 * 60000).title).toBe('In transit');
  });
  it('day done: total hours', () => {
    const r = { ...base, status: 'finished', shift: { start: { final: 0 }, finish: { final: 1 } }, paidMins: 451 } as unknown as DayResult;
    expect(statusLine(r, 0)).toEqual({ title: 'Day done', small: '7h 31m' });
  });
});
