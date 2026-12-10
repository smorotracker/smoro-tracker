// Finding wholesaler stops automatically, without mistaking a food run next door for one.
// codie approved all five checks (10 Dec 2026):
//   1. Apple Maps business lookup on the phone (native module smoro-poi).
//   2. Nearest business wins: if a café or bakery is closer than the wholesaler, it's not a wholesaler stop.
//   3. Stopped 3+ minutes, with a GPS fix of 30 m or better.
//   4. Ask once: "Were you at L&H Southport?" Yes saves it. No never asks about that spot again.
//   5. A wholesaler only starts the day if the shed or a job follows (see day.ts).
// Pure functions only: the lookup and the question live in services/wholesalers.ts.
import { distance, LatLon } from './geo';
import { Ping } from './types';
import type { Visit } from './stops';

/** Default brands to look for (electrical and trade suppliers). Each person can edit the list in Locations. */
export const WHOLESALER_BRANDS = ['L&H', 'Haymans', 'Ideal Electrical', 'CNW', "Middy's", 'Rexel', 'Reece', 'Tradelink', 'Bunnings', 'Polyaire'];

/** The person's list from Locations, or the defaults. */
export const brandsFor = (s: { wsBrands?: string[] }) => (s.wsBrands && s.wsBrands.length ? s.wsBrands : WHOLESALER_BRANDS);

export const WS_MIN_STOP_MINS = 3;
export const WS_MAX_ACCURACY_M = 30;
export const WS_MATCH_M = 60; // the business must be this close to where you stopped
export const WS_DECLINED_M = 100; // "No" covers this area
export const WS_SEARCH_M = 120; // lookup radius (wider than the match, so a closer café is seen)

export type Business = { name: string; category: string; lat: number; lon: number };

/** Apple Maps categories that are food, drink or fuel: never a wholesaler. */
const FOOD = /^MKPOICategory(Bakery|Cafe|Restaurant|FoodMarket|Brewery|Winery|Distillery|Nightlife|GasStation|EVCharger)$/;
export const isFood = (category: string) => FOOD.test(category);

const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean);

/** Short brands written as initials, and the full names they stand for. */
const FULL_NAMES: Record<string, string> = { lh: 'lawrencehanson' };

/**
 * Does a business name match a brand? Ignores capitals, spaces, apostrophes and "&".
 * "Lawrence & Hanson Southport" matches "L&H". Initials alone never match, so a
 * "Lucky House" takeaway is not L&H.
 */
export function brandMatches(name: string, brand: string): boolean {
  const n = tokens(name).filter((w) => w !== 'and');
  const b = tokens(brand).filter((w) => w !== 'and');
  if (!n.length || !b.length) return false;
  const nj = n.join('');
  const bj = b.join('');
  // Whole words, in order, anywhere in the name: "L&H Group", "Haymans Electrical Nerang".
  for (let i = 0; i + b.length <= n.length; i++) if (b.every((w, k) => n[i + k] === w)) return true;
  const full = FULL_NAMES[bj];
  return !!full && nj.startsWith(full);
}

/** Was this a stop worth checking? 3+ minutes, a sharp fix, and not at a saved place. */
export function worthChecking(v: Visit, pings: Ping[], now: number): boolean {
  if (v.place) return false;
  const until = v.leave ?? Math.max(v.lastInside, now);
  if (until - v.arrive < WS_MIN_STOP_MINS * 60_000) return false;
  const inside = pings.filter((p) => p.t >= v.arrive && p.t <= until && p.kind !== 'exit' && distance(p, v) <= 80);
  const best = Math.min(...inside.map((p) => p.acc ?? Infinity));
  return best <= WS_MAX_ACCURACY_M;
}

export type WholesalerHit = { brand: string; business: Business; metres: number };

/**
 * Nearest business wins. Returns the wholesaler only if the closest business to the stop
 * is a listed brand, within 60 m. A café, bakery or servo closer to you means "no".
 */
export function judgeStop(stop: LatLon, businesses: Business[], brands = WHOLESALER_BRANDS): WholesalerHit | null {
  const near = businesses
    .filter((b) => b.name)
    .map((b) => ({ b, d: distance(stop, b) }))
    .sort((x, y) => x.d - y.d);
  const first = near[0];
  if (!first || first.d > WS_MATCH_M) return null;
  if (isFood(first.b.category)) return null; // a bakery is never a wholesaler, whatever its name
  const brand = brands.find((br) => brandMatches(first.b.name, br));
  if (!brand) return null;
  // A tie (within 5 m) with a food place is too close to call.
  if (near.some((x) => x !== first && isFood(x.b.category) && x.d - first.d <= 5)) return null;
  return { brand, business: first.b, metres: Math.round(first.d) };
}

/** Did they already say "No" near here? */
export const declinedNear = (p: LatLon, declined: LatLon[]) => declined.some((d) => distance(p, d) <= WS_DECLINED_M);

/** "L&H Southport": the brand as written, plus the suburb when known. */
export const wholesalerName = (brand: string, suburb?: string | null) => (suburb ? `${brand} ${suburb}` : brand);
