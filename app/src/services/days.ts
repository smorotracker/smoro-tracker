import { computeDay, DayInput, freeze } from '../engine/day';
import { demoPings, demoPlaces } from '../engine/demo';
import { addDays, dayKey } from '../engine/time';
import { DayResult, Ping } from '../engine/types';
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

export async function dayInput(settings: Settings, day: string, now: number): Promise<DayInput> {
  const store = makeStore(settings.demo);
  const [pings, places, overrides, dayOff, frozen, meta] = await Promise.all([
    pingsFor(store, settings.demo, day, now),
    settings.demo ? Promise.resolve(demoPlaces) : store.getPlaces(),
    store.getOverrides(day),
    store.getDayOff(day),
    store.getFrozen(day),
    store.getMeta(day),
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
  };
}

const withNote = (r: DayResult, note?: string): DayResult => (note ? { ...r, note } : r);

/** Every day from `from` to `to`, in small batches. */
export async function loadRange(settings: Settings, from: string, to: string, now = Date.now()): Promise<DayResult[]> {
  const out: DayResult[] = [];
  for (let d = from; d <= to; ) {
    const batch: string[] = [];
    for (let i = 0; i < 14 && d <= to; i++, d = addDays(d, 1)) batch.push(d);
    out.push(...(await Promise.all(batch.map((x) => loadDay(settings, x, now)))));
  }
  return out;
}

export async function loadDay(settings: Settings, day: string, now = Date.now()): Promise<DayResult> {
  const today = dayKey(now);
  if (day > today) return computeDay({ day, pings: [], places: [], now, showHolidays: settings.holidays });
  const [input, meta] = await Promise.all([dayInput(settings, day, now), makeStore(settings.demo).getMeta(day)]);
  return withNote(computeDay(input), meta.note);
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
  const note = (await store.getMeta(today)).note;
  const result = computeDay(input);
  if (result.closeable && !input.frozen) {
    await store.saveFrozen(today, freeze(input));
    return withNote(computeDay({ ...input, frozen: freeze(input) }), note);
  }
  return withNote(result, note);
}
