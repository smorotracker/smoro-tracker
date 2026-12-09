import { computeDay, DayInput, freeze } from '../engine/day';
import { demoPings, demoPlaces } from '../engine/demo';
import { addDays, dayKey } from '../engine/time';
import { DayResult, Ping, Place } from '../engine/types';
import { makeStore, Settings, Store } from './store';

// Loads a day's data and runs the engine. Also the day closer.

async function pingsFor(store: Store, demo: boolean, day: string, now: number): Promise<Ping[]> {
  if (demo) {
    const prev = demoPings(addDays(day, -1), now);
    return [...prev.filter((p) => p.kind !== 'exit').slice(-1), ...demoPings(day, now)];
  }
  const [prev, cur] = await Promise.all([store.getPings(addDays(day, -1)), store.getPings(day)]);
  const seed = prev.filter((p) => p.kind !== 'exit').slice(-1);
  return [...seed, ...cur];
}

/** Saved places. Demo mode starts with sample places, one of them waiting to be checked. */
export async function placesFor(demo: boolean): Promise<Place[]> {
  const store = makeStore(demo);
  const list = await store.getPlaces();
  if (!demo || list.length) return list;
  const seeded = demoPlaces.map((p) =>
    p.id === 'haymans'
      ? { ...p, pending: true, detail: 'Haymans Electrical (sample)', address: 'Sample address, Brisbane QLD' }
      : p,
  );
  await store.savePlaces(seeded);
  return seeded;
}

export async function dayInput(settings: Settings, day: string, now: number): Promise<DayInput> {
  const store = makeStore(settings.demo);
  const [pings, places, overrides, dayOff, frozen, meta, foodFuel] = await Promise.all([
    pingsFor(store, settings.demo, day, now),
    placesFor(settings.demo),
    store.getOverrides(day),
    store.getDayOff(day),
    store.getFrozen(day),
    store.getMeta(day),
    store.getFoodFuel(),
  ]);
  return {
    day,
    pings,
    places,
    now,
    overrides,
    dayOff: dayOff ?? undefined,
    frozen: frozen ?? undefined,
    earlyAnswer: meta.earlyAnswer,
    showHolidays: settings.holidays,
    foodFuel,
  };
}

export async function loadDay(settings: Settings, day: string, now = Date.now()): Promise<DayResult> {
  const today = dayKey(now);
  if (day > today) return computeDay({ day, pings: [], places: [], now, showHolidays: settings.holidays });
  return computeDay(await dayInput(settings, day, now));
}

/**
 * The day closer. Locks every finished day so it never reopens (rule 4).
 * Runs on app open, after every location update, and from the background task.
 * Returns today's result so callers can ask the early-home question.
 */
export async function runCloser(settings: Settings, now = Date.now()): Promise<DayResult> {
  const store = makeStore(settings.demo);
  const today = dayKey(now);
  const last = await store.getLastClosed();
  // Catch up on past days (at most 14 back on first run).
  let day = last ? addDays(last, 1) : addDays(today, -14);
  while (day < today) {
    if (!(await store.getFrozen(day))) {
      await store.saveFrozen(day, freeze(await dayInput(settings, day, now)));
    }
    await store.saveLastClosed(day);
    day = addDays(day, 1);
  }
  const input = await dayInput(settings, today, now);
  const result = computeDay(input);
  if (result.closeable && !input.frozen) {
    await store.saveFrozen(today, freeze(input));
    return computeDay({ ...input, frozen: freeze(input) });
  }
  return result;
}
