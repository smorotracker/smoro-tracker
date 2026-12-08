import { buildVisits, joinStops } from '../engine/stops';
import { addDays, dayKey } from '../engine/time';
import { checkSpots, spotsToCheck } from '../engine/wholesalers';
import { placeSearchAvailable, searchNearby } from '../../modules/place-search';
import { makeStore } from './store';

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
    const [prev, pings, places, checked] = await Promise.all([
      store.getPings(addDays(day, -1)),
      store.getPings(day),
      store.getPlaces(),
      store.getChecked(),
    ]);
    const seed = prev.filter((p) => p.kind !== 'exit').slice(-1);
    const stops = joinStops(buildVisits([...seed, ...pings], places, true), now);
    const spots = spotsToCheck(stops, checked, now);
    if (!spots.length) return false;

    const results = await checkSpots(spots, searchNearby, () => `auto${Date.now()}${Math.floor(Math.random() * 1000)}`);
    const added = results.flatMap((r) => (r.place ? [r.place] : []));
    await store.saveChecked([...checked, ...results.filter((r) => r.ok).map((r) => r.spot)]);
    if (added.length) await store.savePlaces([...(await store.getPlaces()), ...added]);
    return added.length > 0;
  } finally {
    running = false;
  }
}
