import AsyncStorage from '@react-native-async-storage/async-storage';
import { cloud, CloudInfo } from '../../modules/smoro-icloud';
import { makeBackup, unpackBackup } from './backup';
import { getSettings, Settings } from './store';

// iCloud backup: the same backup file as "Back up my data", kept in the person's own
// iCloud Drive (Smoro's private folder there). Smoro never sees it, so the App Store
// privacy label stays "Data Not Collected". Once a day, automatically, while it's on.

export const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_KEY = 'cloudBackupAt'; // local only: when this phone last backed up

export const cloudReady = () => !!cloud;

export const cloudOn = (s: Pick<Settings, 'icloudBackup' | 'demo'>) => s.icloudBackup !== false && !s.demo;

export async function cloudInfo(): Promise<CloudInfo | null> {
  if (!cloud) return null;
  try {
    return await cloud.info();
  } catch {
    return null;
  }
}

export async function lastCloudBackup(): Promise<number | null> {
  try {
    const v = await AsyncStorage.getItem(LAST_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export type CloudResult = { ok: true; at: number; days: number } | { ok: false; why: 'unavailable' | 'off' | 'failed' };

/** Write the backup to iCloud now. */
export async function backupToCloud(now = Date.now()): Promise<CloudResult> {
  if (!cloud) return { ok: false, why: 'unavailable' };
  const info = await cloudInfo();
  if (!info?.available) return { ok: false, why: 'off' };
  try {
    const { text, days } = await makeBackup(now);
    const at = await cloud.write(text);
    await AsyncStorage.setItem(LAST_KEY, String(at));
    return { ok: true, at, days };
  } catch {
    return { ok: false, why: 'failed' };
  }
}

/** True when the daily backup is due. Pure, for tests. */
export const cloudDue = (last: number | null, now: number) => last === null || now - last >= DAY_MS;

/** The once-a-day backup. Safe to call often: does nothing until a day has passed. */
export async function autoCloudBackup(now = Date.now()): Promise<void> {
  if (!cloud) return;
  const s = await getSettings();
  if (!cloudOn(s)) return;
  if (!cloudDue(await lastCloudBackup(), now)) return;
  await backupToCloud(now);
}

export type RestoreResult = { ok: true; days: number } | { ok: false; why: 'unavailable' | 'off' | 'none' | 'slow' | 'bad' | 'failed'; message?: string };

/** Bring the iCloud backup back onto this phone. Days in it replace the same days here.
 *  Tracking stays off until this phone has location permission again. */
export async function restoreFromCloud(keep: Partial<Settings> = {}): Promise<RestoreResult> {
  if (!cloud) return { ok: false, why: 'unavailable' };
  const info = await cloudInfo();
  if (!info?.available) return { ok: false, why: 'off' };
  if (!info.exists) return { ok: false, why: 'none' };
  let text: string | null;
  try {
    text = await cloud.read();
  } catch (e) {
    return { ok: false, why: String(e).includes('downloading') ? 'slow' : 'failed' };
  }
  if (!text) return { ok: false, why: 'none' };
  const r = unpackBackup(text);
  if ('error' in r) return { ok: false, why: 'bad', message: r.error };
  const pairs = r.pairs.map(([k, v]): [string, string] => {
    if (k !== 'settings') return [k, v];
    // Permissions don't move between phones: start with tracking off on this one.
    const s = { ...(JSON.parse(v) as Partial<Settings>), tracking: false, demo: false, ...keep };
    return [k, JSON.stringify(s)];
  });
  try {
    await AsyncStorage.multiSet(pairs);
  } catch {
    return { ok: false, why: 'failed' };
  }
  return { ok: true, days: pairs.filter(([k]) => k.startsWith('pings:')).length };
}

export const CLOUD_WHY: Record<string, string> = {
  unavailable: 'iCloud backup works in the iPhone app.',
  off: 'Sign in to iCloud and turn on iCloud Drive for Smoro in iPhone Settings › your name › iCloud.',
  none: 'No Smoro backup in your iCloud yet.',
  slow: 'The backup is still downloading from iCloud. Try again in a minute.',
  bad: "That backup couldn't be read.",
  failed: "Couldn't reach iCloud. Try again.",
};
