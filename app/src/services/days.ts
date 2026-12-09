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

// Days are worked out once and kept here until something changes (an edit, a new ping,
// a settings change: anything that bumps the app's version). Today and later are kept for
// the current minute only. Switching tabs then costs almost nothing and screens can draw
// straight away from peekDay, without a loading spinner flashing up.
const cache = new Map<string, DayResult>();
let cacheTag = '';

function slot(settings: Settings, day: string, now: number, version: number): string {
  const tag = `${version}|${settings.demo ? 1 : 0}|${settings.holidays ? 1 : 0}`;
  if (tag !== cacheTag) {
    cache.clear();
    cacheTag = tag;
  }
  return day >= dayKey(now) ? `${day}@${Math.floor(now / 60_000)}` : day;
}

/** A day already worked out for this version and minute, or undefined. Never loads. */
export function peekDay(settings: Settings, day: string, now: number, version: number): DayResult | undefined {
  return cache.get(slot(settings, day, now, version));
}

function cached(settings: Settings, day: string, now: number, version: number | undefined, load: () => Promise<DayResult>): Promise<DayResult> {
  if (version === undefined) return load();
  const key = slot(settings, day, now, version);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const tag = cacheTag;
  return load().then((r) => {
    if (cacheTag !== tag) return r;
    // Today is kept per minute: drop earlier minutes so the cache doesn't grow all day.
    if (key.includes('@')) for (const k of cache.keys()) if (k.startsWith(`${day}@`) && k !== key) cache.delete(k);
    cache.set(key, r);
    return r;
  });
}

/** Every day from `from` to `to`, in small batches. */
export async function loadRange(settings: Settings, from: string, to: string, now = Date.now(), version?: number): Promise<DayResult[]> {
  const out: DayResult[] = [];
  for (let d = from; d <= to; ) {
    const batch: string[] = [];
    for (let i = 0; i < 14 && d <= to; i++, d = addDays(d, 1)) batch.push(d);
    out.push(...(await Promise.all(batch.map((x) => loadDay(settings, x, now, version)))));
  }
  return out;
}

/** One day's result. Pass the app's version to let finished days come from the cache. */
export function loadDay(settings: Settings, day: string, now = Date.now(), version?: number): Promise<DayResult> {
  return cached(settings, day, now, version, () => computeLoad(settings, day, now));
}

async function computeLoad(settings: Settings, day: string, now: number): Promise<DayResult> {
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
