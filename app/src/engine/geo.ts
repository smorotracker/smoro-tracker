import type { SavedPlace } from './types';

/** Distance in metres between two points (haversine). */
export function distanceM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** The closest saved place whose radius contains the point, if any. */
export function matchPlace(lat: number, lon: number, places: SavedPlace[]): SavedPlace | undefined {
  let best: SavedPlace | undefined;
  let bestD = Infinity;
  for (const p of places) {
    const d = distanceM(lat, lon, p.lat, p.lon);
    if (d <= p.radius && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}
