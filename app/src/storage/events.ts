import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultSettings, localDate, type LocationEvent, type Settings } from '../engine';

// Raw events are stored per Brisbane day and never edited (the raw event log).
const eventsKey = (date: string) => `smoro:events:${date}`;
const SETTINGS_KEY = 'smoro:settings';

export async function appendEvents(events: LocationEvent[]): Promise<void> {
  const byDate = new Map<string, LocationEvent[]>();
  for (const e of events) {
    const d = localDate(e.t);
    byDate.set(d, [...(byDate.get(d) ?? []), e]);
  }
  for (const [date, list] of byDate) {
    const existing = await loadEvents(date);
    await AsyncStorage.setItem(eventsKey(date), JSON.stringify([...existing, ...list]));
  }
}

export async function loadEvents(date: string): Promise<LocationEvent[]> {
  const raw = await AsyncStorage.getItem(eventsKey(date));
  return raw ? (JSON.parse(raw) as LocationEvent[]) : [];
}

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  return raw ? { ...defaultSettings, ...(JSON.parse(raw) as Partial<Settings>) } : defaultSettings;
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}
