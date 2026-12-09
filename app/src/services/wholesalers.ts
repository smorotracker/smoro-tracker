import { buildVisits, joinStops } from '../engine/stops';
import { addDays, dayKey } from '../engine/time';
import { computeDay } from '../engine/day';
import { checkSpots, isFoodFuel, spotsToCheck } from '../engine/wholesalers';
import { placeSearchAvailable, searchNearby } from '../../modules/place-search';
import { dayInput } from './days';
import { getSettings, makeStore } from './store';

let running = false;

/**
 * Look at today's unsaved stops and ask Apple Maps if any is a wholesaler.
 * Matches are saved as pending places (red dot on Settings). Runs after location updates.
 * Returns true if a place was added (fences need refreshing).
 */
export async function findWholesalers(now = Date.now()): Promise<boolean> {
  if (!placeSearchAvailable || running) return false;
  running = true;
  try {
    const store = makeStore(false);
    const day = dayKey(now);
    const [prev, pings, places, checked, brands] = await Promise.all([
      store.getPings(addDays(day, -1)),
      store.getPings(day),
      store.getPlaces(),
      store.getChecked(),
      store.getBrands(),
    ]);
    const seed = prev.filter((p) => p.kind !== 'exit').slice(-1);
    const stops = joinStops(buildVisits([...seed, ...pings], places, true), now);
    const spots = spotsToCheck(stops, checked, now);
    if (!spots.length) return false;

    const results = await checkSpots(spots, searchNearby, () => `auto${Date.now()}${Math.floor(Math.random() * 1000)}`, brands);
    const added = results.flatMap((r) => (r.place ? [r.place] : []));
    await store.saveChecked([...checked, ...results.filter((r) => r.ok).map((r) => r.spot)]);
    if (added.length) await store.savePlaces([...(await store.getPlaces()), ...added]);
    return added.length > 0;
  } finally {
    running = false;
  }
}

let foodRunning = false;

/**
 * "Start earlier?" offers: ask Apple Maps if a servo, cafe or shop is right there.
 * If so the offer is dropped. Each spot is asked once; a failed search is tried again later.
 */
export async function checkEarlyStarts(now = Date.now()): Promise<void> {
  if (!placeSearchAvailable || foodRunning) return;
  foodRunning = true;
  try {
    const settings = await getSettings();
    if (settings.demo) return;
    const store = makeStore(false);
    const input = await dayInput(settings, dayKey(now), now);
    for (const e of computeDay(input).earlyStarts) {
      if (input.foodFuel?.[e.key] !== undefined) continue;
      try {
        await store.markFoodFuel(e.key, await isFoodFuel(e, searchNearby));
      } catch {
        // no signal: try next time
      }
    }
  } finally {
    foodRunning = false;
  }
}
