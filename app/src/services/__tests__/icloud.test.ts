jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

let mockFile: string | null = null;
let mockSignedIn = true;
jest.mock('../../../modules/smoro-icloud', () => ({
  cloud: {
    info: async () => ({ available: mockSignedIn, exists: mockFile !== null }),
    write: async (t: string) => {
      mockFile = t;
      return 1_000;
    },
    read: async () => mockFile,
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { autoCloudBackup, backupToCloud, cloudDue, DAY_MS, restoreFromCloud } from '../icloud';

const settings = (s: object) => AsyncStorage.setItem('settings', JSON.stringify(s));

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFile = null;
  mockSignedIn = true;
});

describe('iCloud backup', () => {
  it('is due once a day', () => {
    expect(cloudDue(null, 5)).toBe(true);
    expect(cloudDue(0, DAY_MS - 1)).toBe(false);
    expect(cloudDue(0, DAY_MS)).toBe(true);
  });

  it('writes real data only, never demo', async () => {
    await AsyncStorage.multiSet([
      ['pings:2026-12-09', '[]'],
      ['demo:pings:2026-12-09', '[]'],
    ]);
    const r = await backupToCloud(Date.parse('2026-12-10T08:00:00Z'));
    expect(r).toEqual({ ok: true, at: 1_000, days: 1 });
    expect(mockFile).toContain('pings:2026-12-09');
    expect(mockFile).not.toContain('demo:');
  });

  it('says when iCloud is off', async () => {
    mockSignedIn = false;
    expect(await backupToCloud()).toEqual({ ok: false, why: 'off' });
  });

  it('auto backup skips demo mode and runs when on', async () => {
    await settings({ demo: true });
    await autoCloudBackup(DAY_MS * 10);
    expect(mockFile).toBeNull();
    await settings({ demo: false });
    await autoCloudBackup(DAY_MS * 10);
    expect(mockFile).not.toBeNull();
  });

  it('auto backup respects the switch', async () => {
    await settings({ demo: false, icloudBackup: false });
    await autoCloudBackup(DAY_MS * 10);
    expect(mockFile).toBeNull();
  });

  it('restore brings days back with tracking off until this phone allows location', async () => {
    await settings({ demo: false, tracking: true, onboarded: true, payRate: 31 });
    await AsyncStorage.setItem('pings:2026-12-09', '[{"t":1}]');
    await backupToCloud();
    await AsyncStorage.clear();
    const r = await restoreFromCloud({ onboarded: false });
    expect(r).toEqual({ ok: true, days: 1 });
    expect(await AsyncStorage.getItem('pings:2026-12-09')).toBe('[{"t":1}]');
    const s = JSON.parse((await AsyncStorage.getItem('settings'))!);
    expect(s).toMatchObject({ tracking: false, demo: false, onboarded: false, payRate: 31 });
  });

  it('restore with nothing in iCloud', async () => {
    expect(await restoreFromCloud()).toEqual({ ok: false, why: 'none' });
  });
});
