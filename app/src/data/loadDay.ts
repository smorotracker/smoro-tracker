import { at, decideDay, localDate, type DayResult, type LocationEvent } from '../engine';
import { demoEvents, demoPlaces } from '../dev/demoDay';
import {
  loadDayOff,
  loadEvents,
  loadOverrides,
  loadResult,
  loadSettings,
  saveResult,
  type AppSettings,
} from '../storage/events';

export interface LoadedDay {
  day: DayResult;
  events: LocationEvent[];
  settings: AppSettings;
}

/** Loads one day and decides it. Closed days are saved so they never reopen (rule 4). */
export async function loadDay(date: string, now = Date.now()): Promise<LoadedDay> {
  const stored = await loadSettings();
  const settings = stored.demo ? { ...stored, places: demoPlaces } : stored;
  const isFuture = date > localDate(now);
  const events = isFuture ? [] : stored.demo ? demoEventsUpTo(date, now) : await loadEvents(date);
  const [previous, overrides, dayOff] = stored.demo
    ? [undefined, undefined, undefined]
    : await Promise.all([loadResult(date), loadOverrides(date), loadDayOff(date)]);

  const day = decideDay(date, events, settings, {
    now,
    previous,
    overrides,
    dayOff,
    closeAt: at(date, '21:42'),
  });

  if (!stored.demo && day.status === 'closed' && previous?.status !== 'closed') {
    await saveResult(day);
  }
  return { day, events, settings };
}

/** Demo data for weekdays only, cut off at "now" so today plays out live. */
function demoEventsUpTo(date: string, now: number): LocationEvent[] {
  const wd = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (wd === 0 || wd === 6) return [];
  return demoEvents(date).filter((e) => e.t <= now);
}
