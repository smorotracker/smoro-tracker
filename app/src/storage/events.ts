import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultSettings, localDate, type DayOff, type DayOverrides, type DayResult, type LocationEvent, type Settings } from '../engine';

// Raw events are stored per Brisbane day and never edited (the raw event log).
const eventsKey = (date: string) => `smoro:events:${date}`;
const resultKey = (date: string) => `smoro:result:${date}`;
const overridesKey = (date: string) => `smoro:overrides:${date}`;
const dayOffKey = (date: string) => `smoro:dayoff:${date}`;
const SETTINGS_KEY = 'smoro:settings';

async function getJson<T>(key: string): Promise<T | undefined> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : undefined;
}
const setJson = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

// Appends run one at a time, so two quick deliveries can't overwrite each other.
let queue: Promise<void> = Promise.resolve();

export function appendEvents(events: LocationEvent[]): Promise<void> {
  queue = queue.then(() => doAppend(events)).catch(() => undefined);
  return queue;
}

async function doAppend(events: LocationEvent[]): Promise<void> {
  const byDate = new Map<string, LocationEvent[]>();
  for (const e of events) {
    const d = localDate(e.t);
    byDate.set(d, [...(byDate.get(d) ?? []), e]);
  }
  for (const [date, list] of byDate) {
    const existing = await loadEvents(date);
    await setJson(eventsKey(date), [...existing, ...list]);
  }
}

export async function loadEvents(date: string): Promise<LocationEvent[]> {
  return (await getJson<LocationEvent[]>(eventsKey(date))) ?? [];
}

export const loadResult = (date: string) => getJson<DayResult>(resultKey(date));
export const saveResult = (r: DayResult) => setJson(resultKey(r.date), r);
export const loadOverrides = (date: string) => getJson<DayOverrides>(overridesKey(date));
export const saveOverrides = (date: string, o: DayOverrides) => setJson(overridesKey(date), o);
export const loadDayOff = (date: string) => getJson<DayOff>(dayOffKey(date));
export const saveDayOff = (date: string, d: DayOff | null) =>
  d ? setJson(dayOffKey(date), d) : AsyncStorage.removeItem(dayOffKey(date));

export interface AppSettings extends Settings {
  /** Shows a made-up demo day instead of real data (for testing without a phone). */
  demo: boolean;
  /** Shows QLD public holidays on future weeks. */
  showHolidays: boolean;
}

export const defaultAppSettings: AppSettings = { ...defaultSettings, demo: false, showHolidays: true };

export async function loadSettings(): Promise<AppSettings> {
  return { ...defaultAppSettings, ...((await getJson<Partial<AppSettings>>(SETTINGS_KEY)) ?? {}) };
}

export const saveSettings = (s: AppSettings) => setJson(SETTINGS_KEY, s);
