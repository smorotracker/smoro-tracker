// Hands the person's own settings to the engine: time zone, state, pay rates, overtime and
// work week. Called by the app on start and on every settings change, and by background
// wake-ups (which can run before the app screen ever opens).
import { setHolidayState, stateForZone } from '../engine/holidays';
import { DEMO_RATE, setDayRates, setOrdinaryRate, setOvertime } from '../engine/rates';
import { setTimeZone, timeZone } from '../engine/time';
import { setWorkWeek } from '../engine/workWeek';
import type { Settings } from './store';
import { setBreaks } from '../engine/breaks';

/** The phone's time zone name, e.g. "Australia/Sydney". */
export function deviceZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function applySettings(s: Settings) {
  setTimeZone(deviceZone());
  setHolidayState(s.holidayState ?? stateForZone(timeZone()));
  // Demo data needs some rate to show pay; real use waits for the person's own.
  setOrdinaryRate(s.payRate ?? (s.demo ? DEMO_RATE : undefined));
  setDayRates({ sat: s.satRate, sun: s.sunRate, holiday: s.holidayRate });
  setOvertime(s.overtime);
  setWorkWeek(s.workWeek);
  // Lunch length lived in Work week for a day (10 Dec 2026): carry it over.
  const oldLunch = (s.workWeek as { lunchMins?: number } | undefined)?.lunchMins;
  setBreaks({ ...(oldLunch !== undefined ? { mins: oldLunch } : {}), ...s.breaks });
}
