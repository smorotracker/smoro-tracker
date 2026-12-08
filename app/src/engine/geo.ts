const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export type LatLon = { lat: number; lon: number };

/** Distance in metres. */
export function distance(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function centroid(points: LatLon[]): LatLon {
  const n = points.length || 1;
  return {
    lat: points.reduce((a, p) => a + p.lat, 0) / n,
    lon: points.reduce((a, p) => a + p.lon, 0) / n,
  };
}
