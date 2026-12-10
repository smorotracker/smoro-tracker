import AsyncStorage from '@react-native-async-storage/async-storage';

// Everything lives on the phone with no account, so a lost phone = lost hours.
// A backup is one JSON text holding every real (not demo) key. Send it to yourself.

export const BACKUP_APP = 'smoro';
export const BACKUP_VERSION = 1;

export type Backup = {
  app: typeof BACKUP_APP;
  version: number;
  made: string; // ISO time
  data: Record<string, unknown>;
};

/** Build the backup from raw storage pairs. Demo data and bad JSON are left out. */
export function packBackup(pairs: readonly (readonly [string, string | null])[], now: number): Backup {
  const data: Record<string, unknown> = {};
  for (const [k, v] of pairs) {
    if (k.startsWith('demo:') || v === null) continue;
    try {
      data[k] = JSON.parse(v);
    } catch {
      // skip a damaged key rather than lose the whole backup
    }
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, made: new Date(now).toISOString(), data };
}

/** Check a pasted backup. Returns the pairs to write, or an error to show. */
export function unpackBackup(text: string): { pairs: [string, string][] } | { error: string } {
  let b: Partial<Backup>;
  try {
    b = JSON.parse(text);
  } catch {
    return { error: "That isn't a Smoro backup." };
  }
  if (!b || b.app !== BACKUP_APP || typeof b.data !== 'object' || b.data === null) return { error: "That isn't a Smoro backup." };
  if ((b.version ?? 0) > BACKUP_VERSION) return { error: 'This backup is from a newer Smoro. Update the app first.' };
  const pairs = Object.entries(b.data)
    .filter(([k]) => !k.startsWith('demo:'))
    .map(([k, v]) => [k, JSON.stringify(v)] as [string, string]);
  return { pairs };
}

export async function makeBackup(now = Date.now()): Promise<{ text: string; days: number }> {
  const keys = await AsyncStorage.getAllKeys();
  // The profile photo stays out: keeps backups small.
  const pairs = await AsyncStorage.multiGet(keys.filter((k) => !k.startsWith('demo:') && k !== 'profilePhoto'));
  const b = packBackup(pairs, now);
  const days = Object.keys(b.data).filter((k) => k.startsWith('pings:')).length;
  return { text: JSON.stringify(b), days };
}
