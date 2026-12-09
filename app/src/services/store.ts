import AsyncStorage from '@react-native-async-storage/async-storage';
import { DayOff, FrozenDay, Overrides, Ping, Place } from '../engine/types';
import { DEFAULT_BRANDS } from '../engine/wholesalers';

// Everything is kept on the phone. One key per day for pings.
// Demo mode keeps its edits under a separate prefix so it never touches real data.

export type Settings = {
  tracking: boolean;
  holidays: boolean;
  demo: boolean;
};

export type DayMeta = {
  earlyAsked?: boolean;
  earlyAnswer?: 'yes' | 'no';
};

const DEFAULT_SETTINGS: Settings = { tracking: false, holidays: true, demo: true };

async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function setJSON(key: string, v: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(v));
  } catch {
    // Storage blocked (e.g. a locked-down browser preview): carry on without saving.
  }
}

// ---- settings (shared by demo and real) ----
export const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await getJSON<Partial<Settings>>('settings', {})) });
export const saveSettings = (s: Settings) => setJSON('settings', s);

// ---- savings (shared by demo and real: it's his real money) ----
// Defaults are from the Muse tracker: Bali trip, $1,500 goal, and the December bills.
export type Savings = { trip: string; from: string; to: string; target: number; saved: number };
export type Bill = { id: string; label: string; date: string; amount: number; paid: boolean };

const DEFAULT_SAVINGS: Savings = { trip: 'Bali', from: '2027-02-01', to: '2027-02-12', target: 1500, saved: 0 };
const DEFAULT_BILLS: Bill[] = [
  { id: 'b1', label: 'Bill', date: '2026-12-05', amount: 477, paid: false },
  { id: 'b2', label: 'Bill', date: '2026-12-14', amount: 311, paid: false },
  { id: 'b3', label: 'To Mik', date: '2026-12-24', amount: 421, paid: false },
];

export const getSavings = async () => ({ ...DEFAULT_SAVINGS, ...(await getJSON<Partial<Savings>>('savings', {})) });
export const saveSavings = (s: Savings) => setJSON('savings', s);
export const getBills = () => getJSON<Bill[]>('bills', DEFAULT_BILLS);
export const saveBills = (b: Bill[]) => setJSON('bills', b);

// ---- per-mode data ----
export function makeStore(demo: boolean) {
  const k = (key: string) => (demo ? `demo:${key}` : key);
  return {
    getPings: (day: string) => getJSON<Ping[]>(k(`pings:${day}`), []),
    async addPings(day: string, add: Ping[]) {
      const cur = await getJSON<Ping[]>(k(`pings:${day}`), []);
      await setJSON(k(`pings:${day}`), [...cur, ...add]);
    },
    getPlaces: () => getJSON<Place[]>(k('places'), []),
    savePlaces: (p: Place[]) => setJSON(k('places'), p),
    getOverrides: (day: string) => getJSON<Overrides>(k(`ov:${day}`), {}),
    saveOverrides: (day: string, o: Overrides) => setJSON(k(`ov:${day}`), o),
    getDayOff: (day: string) => getJSON<DayOff | null>(k(`off:${day}`), null),
    async saveDayOff(day: string, d: DayOff | null) {
      if (d) await setJSON(k(`off:${day}`), d);
      else await AsyncStorage.removeItem(k(`off:${day}`)).catch(() => {});
    },
    getFrozen: (day: string) => getJSON<FrozenDay | null>(k(`closed:${day}`), null),
    saveFrozen: (day: string, f: FrozenDay) => setJSON(k(`closed:${day}`), f),
    getMeta: (day: string) => getJSON<DayMeta>(k(`meta:${day}`), {}),
    saveMeta: (day: string, m: DayMeta) => setJSON(k(`meta:${day}`), m),
    getLastClosed: () => getJSON<string | null>(k('lastClosed'), null),
    saveLastClosed: (day: string) => setJSON(k('lastClosed'), day),
    getChecked: () => getJSON<{ lat: number; lon: number }[]>(k('checkedSpots'), []),
    saveChecked: (c: { lat: number; lon: number }[]) => setJSON(k('checkedSpots'), c.slice(-500)),
    getLastPing: () => getJSON<Ping | null>(k('lastPing'), null),
    saveLastPing: (p: Ping) => setJSON(k('lastPing'), p),
    getBrands: () => getJSON<string[]>(k('brands'), DEFAULT_BRANDS),
    saveBrands: (b: string[]) => setJSON(k('brands'), b),
    getFoodFuel: () => getJSON<Record<string, boolean>>(k('foodFuel'), {}),
    async markFoodFuel(key: string, v: boolean) {
      const cur = await getJSON<Record<string, boolean>>(k('foodFuel'), {});
      await setJSON(k('foodFuel'), { ...cur, [key]: v });
    },
    getPingCount: async (day: string) => (await getJSON<Ping[]>(k(`pings:${day}`), [])).length,
  };
}

export type Store = ReturnType<typeof makeStore>;
