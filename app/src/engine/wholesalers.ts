import { distance, LatLon } from './geo';
import { RULES } from './rules';
import { MIN } from './time';
import { Place } from './types';
import type { Visit } from './stops';

// Rule 8: wholesalers. When Codie stops somewhere unsaved, the phone asks Apple Maps
// what is there. A match is auto-saved as "pending" (it counts as work straight away)
// until he taps Keep or Delete in Settings. No notifications.

export type Found = { name: string; lat: number; lon: number; address: string };
export type SearchFn = (lat: number, lon: number, query: string, radius: number) => Promise<Found[]>;

export const WHOLESALERS: { brand: string; query: string; match: RegExp }[] = [
  { brand: 'L&H', query: 'L&H', match: /\bL\s*&\s*H\b|lawrence\s*(&|and)\s*hanson/i },
  { brand: 'Haymans', query: 'Haymans Electrical', match: /\bhaymans?\b/i },
  { brand: 'Ideal Electrical', query: 'Ideal Electrical', match: /\bideal electrical\b/i },
  { brand: 'CNW', query: 'CNW Electrical', match: /\bcnw\b/i },
  { brand: 'Bunnings', query: 'Bunnings', match: /\bbunnings\b/i },
  { brand: 'Polyaire', query: 'Polyaire', match: /\bpolyaire\b/i },
];

export type BrandRule = { brand: string; query: string; match: RegExp };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Search rule for a brand name. Known brands use their tuned rule; new ones match every word. */
export function brandRule(name: string): BrandRule {
  const known = WHOLESALERS.find((w) => w.brand.toLowerCase() === name.trim().toLowerCase());
  if (known) return known;
  const words = name.trim().split(/\s+/).filter(Boolean).map(escape);
  return { brand: name.trim(), query: name.trim(), match: new RegExp(words.map((w) => `(?=.*\\b${w}\\b)`).join(''), 'i') };
}

export const DEFAULT_BRANDS = WHOLESALERS.map((w) => w.brand);

/** Nearest search result that is really this brand and close enough. */
export function pickMatch(found: Found[], spot: LatLon, match: RegExp): Found | null {
  let best: Found | null = null;
  let bestD = Infinity;
  for (const f of found) {
    const d = distance(spot, f);
    if (d <= RULES.wholesalerSearchM && match.test(f.name) && d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best;
}

/** Unsaved stops not already checked. */
export function spotsToCheck(stops: Visit[], checked: LatLon[], now: number): Visit[] {
  return stops.filter(
    (v) =>
      !v.place &&
      ((v.leave ?? now) - v.arrive) / MIN >= RULES.minStopMins &&
      !checked.some((c) => distance(c, v) <= RULES.wholesalerSearchM),
  );
}

export type CheckResult = { spot: LatLon; ok: boolean; place?: Place };

/**
 * Ask Apple Maps about each spot. ok = the search worked (so the spot can be marked checked).
 * The place is saved where he actually stopped (not the shop's map pin), 60 m radius.
 */
export async function checkSpots(
  spots: Visit[],
  search: SearchFn,
  makeId: () => string,
  brands: string[] = DEFAULT_BRANDS,
): Promise<CheckResult[]> {
  const rules = brands.map(brandRule);
  const out: CheckResult[] = [];
  for (const v of spots) {
    const spot = { lat: v.lat, lon: v.lon };
    try {
      let place: Place | undefined;
      for (const w of rules) {
        const hit = pickMatch(await search(v.lat, v.lon, w.query, RULES.wholesalerSearchM), spot, w.match);
        if (hit) {
          place = {
            id: makeId(),
            name: w.brand,
            kind: 'wholesaler',
            radius: RULES.wholesalerRadiusM,
            lat: v.lat,
            lon: v.lon,
            pending: true,
            address: hit.address,
            detail: hit.name,
          };
          break;
        }
      }
      out.push({ spot, ok: true, place });
    } catch {
      out.push({ spot, ok: false }); // no signal etc: try again next time
    }
  }
  return out;
}

// "Start earlier?" food / fuel filter (Muse tracker): a servo, cafe or shop within 40 m
// means the stop was for food or fuel, not work. Throws if the search fails (try again later).
export const FOOD_FUEL_QUERIES = ['petrol station', 'convenience store', 'fast food', 'cafe', 'restaurant', 'bakery', 'supermarket'];

export async function isFoodFuel(spot: LatLon, search: SearchFn): Promise<boolean> {
  for (const q of FOOD_FUEL_QUERIES) {
    const found = await search(spot.lat, spot.lon, q, RULES.foodFuelM * 3);
    if (found.some((f) => distance(spot, f) <= RULES.foodFuelM)) return true;
  }
  return false;
}
