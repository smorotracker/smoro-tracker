import AsyncStorage from '@react-native-async-storage/async-storage';
import { demoPlaces } from '../engine/demo';
import { DayOff, FrozenDay, Overrides, Ping, Place } from '../engine/types';
import type { WorkWeek } from '../engine/workWeek';
import type { LatLon } from '../engine/geo';
import type { LogbookSetup } from '../engine/logbook';
import type { OvertimeStep } from '../engine/rates';
import type { BreakSettings } from '../engine/breaks';

/** A possible wholesaler stop waiting for a Yes/No ("Were you at L&H Southport?"). */
export type WsAsk = { id: string; brand: string; name: string; lat: number; lon: number; arrive: number };

// Demo: one sample question so the preview shows the card. Made-up spot near Molendinar.
const DEMO_WS: WsAsk[] = [{ id: 'demo-ws', brand: "Middy's", name: "Middy's Molendinar", lat: -27.9735, lon: 153.3605, arrive: Date.parse('2026-12-09T06:41:00+10:00') }];

// Everything is kept on the phone. One key per day for pings.
// Demo mode keeps its edits under a separate prefix so it never touches real data.

export type Settings = {
  tracking: boolean;
  holidays: boolean;
  demo: boolean;
  weekReminder: boolean; // Wednesday 5pm: check this pay week
  onboarded: boolean; // welcome screens done
  shiftAlerts: boolean; // heads-up when clocked on and when the day is done
  pro: boolean; // Smoro Pro unlocked (preview: a free switch until App Store payments exist)
  profileName?: string; // for PDF timesheets and invoices
  profileAbn?: string;
  billTo?: string;
  payRate?: number; // ordinary $/h; empty = the default rate
  satRate?: number; // own $/h for Saturdays; empty = paid like a weekday
  sunRate?: number; // own $/h for Sundays
  holidayRate?: number; // own $/h for public holidays
  holidayState?: string; // AuState for public holidays; empty = QLD
  logbook?: LogbookSetup; // car logbook for tax (Pro)
  wsBrands?: string[]; // supplier brands to look for (Locations); empty = the defaults
  overtime?: OvertimeStep[]; // overtime steps (Profile › Pay); empty = 1.5× for 2 h, then 2×
  breaks?: Partial<BreakSettings>; // Profile › Breaks; empty = 30 min unpaid, 11:30–1:30, all parts on
  icloudBackup?: boolean; // daily backup to your own iCloud; empty = on
  profileTrade?: string; // e.g. Electrical apprentice
  lock?: boolean; // Face ID to open the app
  workWeek?: Partial<WorkWeek>; // days, usual hours, pay week start (Profile > Work week)
};

export type DayMeta = {
  earlyAsked?: boolean;
  earlyAnswer?: 'yes' | 'no';
  note?: string;
  onSent?: boolean; // "On since" heads-up sent
  offSent?: boolean; // "Off at" heads-up sent
  leftReminded?: boolean; // "Still clocked on?" sent after GPS saw them leave
  breakAsked?: string[]; // stops already asked "Were you on break?"
};

export const DEFAULT_SETTINGS: Settings = { tracking: false, holidays: true, demo: true, weekReminder: true, onboarded: false, shiftAlerts: true, pro: false };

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

// ---- profile photo (a small JPEG as a data URI, on this phone only) ----
export const getPhoto = () => getJSON<string | null>('profilePhoto', null);
export const savePhoto = async (uri: string | null) => {
  if (uri) await setJSON('profilePhoto', uri);
  else await AsyncStorage.removeItem('profilePhoto').catch(() => {});
};

// ---- per-mode data ----
export function makeStore(demo: boolean) {
  const k = (key: string) => (demo ? `demo:${key}` : key);
  return {
    getPings: (day: string) => getJSON<Ping[]>(k(`pings:${day}`), []),
    async addPings(day: string, add: Ping[]) {
      const cur = await getJSON<Ping[]>(k(`pings:${day}`), []);
      await setJSON(k(`pings:${day}`), [...cur, ...add]);
    },
    // Demo places start as the sample ones; edits to them stay in demo.
    getPlaces: () => getJSON<Place[]>(k('places'), demo ? demoPlaces : []),
    savePlaces: (p: Place[]) => setJSON(k('places'), p),
    getWsPending: () => getJSON<WsAsk[]>(k('wsPending'), demo ? DEMO_WS : []),
    saveWsPending: (a: WsAsk[]) => setJSON(k('wsPending'), a),
    getWsDeclined: () => getJSON<LatLon[]>(k('wsDeclined'), []),
    saveWsDeclined: (d: LatLon[]) => setJSON(k('wsDeclined'), d),
    getWsChecked: () => getJSON<string[]>(k('wsChecked'), []),
    saveWsChecked: (c: string[]) => setJSON(k('wsChecked'), c.slice(-300)),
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
    getPayslip: (weekStart: string) => getJSON<number | null>(k(`payslip:${weekStart}`), null),
    async savePayslip(weekStart: string, hours: number | null) {
      if (hours === null) await AsyncStorage.removeItem(k(`payslip:${weekStart}`)).catch(() => {});
      else await setJSON(k(`payslip:${weekStart}`), hours);
    },
    getLastPing: () => getJSON<Ping | null>(k('lastPing'), null),
    saveLastPing: (p: Ping) => setJSON(k('lastPing'), p),
  };
}

export type Store = ReturnType<typeof makeStore>;
