const mockMem = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k: string) => mockMem.get(k) ?? null,
  setItem: async (k: string, v: string) => void mockMem.set(k, v),
}));
import { loadDay, peekDay } from '../days';
import { DEFAULT_SETTINGS } from '../store';

const now = Date.UTC(2026, 11, 9, 2); // Wed 9 Dec, noon in Brisbane
const s = { ...DEFAULT_SETTINGS, demo: true };

describe('finished-day cache', () => {
  it('reuses a finished day until the version changes', async () => {
    const a = await loadDay(s, '2026-12-08', now, 1);
    expect(await loadDay(s, '2026-12-08', now, 1)).toBe(a);
    const c = await loadDay(s, '2026-12-08', now, 2);
    expect(c).not.toBe(a);
    expect(c).toEqual(a);
  });
  it('keeps today for the current minute only', async () => {
    const a = await loadDay(s, '2026-12-09', now, 1);
    expect(await loadDay(s, '2026-12-09', now + 5_000, 1)).toBe(a);
    expect(await loadDay(s, '2026-12-09', now + 60_000, 1)).not.toBe(a);
    expect(peekDay(s, '2026-12-09', now, 1)).toBeUndefined(); // the old minute is dropped
  });
  it('peeks without loading', async () => {
    expect(peekDay(s, '2026-12-01', now, 1)).toBeUndefined();
    const a = await loadDay(s, '2026-12-01', now, 1);
    expect(peekDay(s, '2026-12-01', now, 1)).toBe(a);
  });
  it('skips the cache when no version is given', async () => {
    const a = await loadDay(s, '2026-12-07', now);
    expect(await loadDay(s, '2026-12-07', now)).not.toBe(a);
  });
});
