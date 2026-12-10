// Spots wholesaler stops and asks once: "Were you at L&H Southport?". iPhone, real tracking only.
// The checks themselves are in engine/wholesalers.ts. Nothing is saved without a "Yes".
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { nearbyBusinesses } from '../../modules/smoro-poi';
import { distance } from '../engine/geo';
import { RULES } from '../engine/rules';
import { buildVisits } from '../engine/stops';
import { fmtTime } from '../engine/time';
import { brandsFor, declinedNear, judgeStop, WS_DECLINED_M, WS_SEARCH_M, wholesalerName, worthChecking } from '../engine/wholesalers';
import { addressFor } from './address';
import { makeStore, Settings, WsAsk } from './store';

export const WS_CATEGORY = 'wholesaler';

export async function setupWholesalerCategory() {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync(WS_CATEGORY, [
    { identifier: 'ws-yes', buttonTitle: 'Yes, save it', options: { opensAppToForeground: false } },
    { identifier: 'ws-no', buttonTitle: 'No', options: { opensAppToForeground: false } },
  ]);
}

let running = false;

/** Look at today's stops for a wholesaler. Called after new location data. Best effort, never throws. */
export async function findWholesalers(day: string, settings: Settings, now = Date.now()) {
  if (settings.demo || !settings.tracking || Platform.OS !== 'ios' || running) return;
  running = true;
  try {
    const st = makeStore(false);
    const [all, places, pending, declined, checked] = await Promise.all([
      st.getPings(day),
      st.getPlaces(),
      st.getWsPending(),
      st.getWsDeclined(),
      st.getWsChecked(),
    ]);
    const pings = all.filter((p) => p.kind === 'enter' || p.kind === 'exit' || p.acc === undefined || p.acc <= RULES.maxAccuracyM);
    let changed = false;
    for (const v of buildVisits(pings, places, true)) {
      const key = `${day}:${v.arrive}`;
      if (checked.includes(key) || !worthChecking(v, pings, now)) continue; // not 3 min yet: look again later
      if (declinedNear(v, declined) || pending.some((a) => distance(a, v) <= WS_DECLINED_M)) {
        checked.push(key);
        changed = true;
        continue;
      }
      const found = await nearbyBusinesses(v.lat, v.lon, WS_SEARCH_M);
      if (found === null) continue; // lookup unavailable right now: try on the next wake-up
      checked.push(key);
      changed = true;
      const hit = judgeStop(v, found, brandsFor(settings));
      if (!hit) continue;
      const addr = await addressFor(hit.business.lat, hit.business.lon);
      const ask: WsAsk = {
        id: `ws${v.arrive}`,
        brand: hit.brand,
        name: wholesalerName(hit.brand, addr?.suburb),
        lat: hit.business.lat,
        lon: hit.business.lon,
        arrive: v.arrive,
      };
      pending.push(ask);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Were you at ${ask.name}?`,
          body: `You stopped there at ${fmtTime(ask.arrive)}. Yes saves it as a wholesaler.`,
          categoryIdentifier: WS_CATEGORY,
          data: { wsId: ask.id },
        },
        trigger: null,
      }).catch(() => {});
    }
    if (changed) await Promise.all([st.saveWsChecked(checked), st.saveWsPending(pending)]);
  } catch {
    // A missed lookup only means no question this time.
  } finally {
    running = false;
  }
}

/** Yes: save it as a wholesaler (today's stop becomes work). No: never ask about this spot again. */
export async function answerWholesaler(id: string, yes: boolean, demo: boolean): Promise<boolean> {
  const st = makeStore(demo);
  const pending = await st.getWsPending();
  const ask = pending.find((a) => a.id === id);
  if (!ask) return false;
  await st.saveWsPending(pending.filter((a) => a.id !== id));
  if (yes) {
    const places = await st.getPlaces();
    await st.savePlaces([...places, { id: `p${Date.now()}`, name: ask.name, kind: 'wholesaler', radius: RULES.wholesalerRadiusM, lat: ask.lat, lon: ask.lon }]);
  } else {
    await st.saveWsDeclined([...(await st.getWsDeclined()), { lat: ask.lat, lon: ask.lon }]);
  }
  return yes;
}
