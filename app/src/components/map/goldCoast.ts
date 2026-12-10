// PREVIEW ONLY: a hand-drawn, rough Gold Coast basemap for the web preview (which can't load map tiles).
// Imported only by MapCard.tsx (web). The iPhone app uses MapCard.native.tsx with real Esri tiles,
// so none of this ships in the iPhone build. Shapes are approximate, not survey accurate.

type P = [number, number]; // [lat, lon]

/** Ocean coastline, north to south (land is west of it). */
const coast: P[] = [
  [-27.8, 153.432], [-27.86, 153.434], [-27.92, 153.433], [-27.955, 153.429], // South Stradbroke to The Spit
  [-27.975, 153.431], [-28.0, 153.433], [-28.03, 153.437], [-28.05, 153.441], [-28.07, 153.446],
  [-28.09, 153.455], [-28.115, 153.47], [-28.13, 153.486], [-28.15, 153.505], [-28.165, 153.54], [-28.2, 153.56],
];
/** Ocean: coast plus far-east corners. */
export const OCEAN: P[] = [...coast, [-28.2, 153.8], [-27.8, 153.8]];

/** The Broadwater (between Southport/Labrador and South Stradbroke). */
export const BROADWATER: P[] = [
  [-27.8, 153.392], [-27.86, 153.395], [-27.9, 153.4], [-27.93, 153.404], [-27.955, 153.408],
  [-27.968, 153.414], [-27.975, 153.421], [-27.962, 153.424], [-27.94, 153.423], [-27.9, 153.424], [-27.8, 153.42],
];

/** Rivers and creeks (lines). */
export const RIVERS: P[][] = [
  // Nerang River, out to the Broadwater behind Surfers
  [[-28.03, 153.27], [-28.01, 153.3], [-27.998, 153.33], [-27.993, 153.36], [-28.006, 153.385], [-27.997, 153.402],
   [-28.003, 153.416], [-27.988, 153.424], [-27.975, 153.421]],
  // Tallebudgera Creek
  [[-28.12, 153.38], [-28.11, 153.41], [-28.105, 153.44], [-28.1, 153.462]],
  // Coomera River
  [[-27.86, 153.28], [-27.865, 153.33], [-27.85, 153.37], [-27.855, 153.394]],
];

export type Road = { kind: 'motorway' | 'main'; pts: P[] };
export const ROADS: Road[] = [
  // M1 Pacific Motorway
  { kind: 'motorway', pts: [[-27.8, 153.3], [-27.86, 153.32], [-27.92, 153.33], [-27.97, 153.335], [-28.0, 153.33], [-28.04, 153.345], [-28.07, 153.365], [-28.1, 153.4], [-28.13, 153.45], [-28.155, 153.5], [-28.175, 153.53]] },
  // Gold Coast Highway
  { kind: 'main', pts: [[-27.86, 153.385], [-27.92, 153.396], [-27.955, 153.405], [-27.975, 153.418], [-27.99, 153.428], [-28.03, 153.432], [-28.07, 153.442], [-28.09, 153.45], [-28.12, 153.472], [-28.15, 153.505], [-28.168, 153.535]] },
  // Smith Street Motorway
  { kind: 'main', pts: [[-27.968, 153.338], [-27.966, 153.37], [-27.965, 153.4], [-27.966, 153.41]] },
  // Nerang–Broadbeach Road
  { kind: 'main', pts: [[-27.998, 153.335], [-28.015, 153.37], [-28.025, 153.4], [-28.032, 153.432]] },
  // Robina / Bermuda St
  { kind: 'main', pts: [[-28.075, 153.37], [-28.05, 153.395], [-28.02, 153.408], [-27.985, 153.41], [-27.965, 153.405]] },
  // Southport–Burleigh Road
  { kind: 'main', pts: [[-27.975, 153.41], [-28.02, 153.42], [-28.06, 153.43], [-28.09, 153.448]] },
  // Nerang–Murwillumbah Road (Hinterland)
  { kind: 'main', pts: [[-28.0, 153.33], [-28.03, 153.3], [-28.06, 153.27], [-28.1, 153.25]] },
  // Gold Coast–Springbrook Road (Mudgeeraba)
  { kind: 'main', pts: [[-28.075, 153.365], [-28.08, 153.33], [-28.09, 153.3], [-28.12, 153.28]] },
  // Southport–Nerang Road
  { kind: 'main', pts: [[-27.97, 153.405], [-27.98, 153.37], [-27.995, 153.34]] },
  // Oxenford / Coomera link
  { kind: 'main', pts: [[-27.89, 153.315], [-27.9, 153.35], [-27.92, 153.39]] },
];

export const SUBURBS: { name: string; lat: number; lon: number; big?: boolean }[] = [
  { name: 'Southport', lat: -27.968, lon: 153.398, big: true },
  { name: 'Surfers Paradise', lat: -28.0, lon: 153.418, big: true },
  { name: 'Broadbeach', lat: -28.031, lon: 153.42 },
  { name: 'Nerang', lat: -27.993, lon: 153.318, big: true },
  { name: 'Robina', lat: -28.077, lon: 153.385, big: true },
  { name: 'Burleigh Heads', lat: -28.092, lon: 153.442 },
  { name: 'Mudgeeraba', lat: -28.083, lon: 153.355 },
  { name: 'Helensvale', lat: -27.915, lon: 153.335 },
  { name: 'Labrador', lat: -27.943, lon: 153.394 },
  { name: 'Ashmore', lat: -27.987, lon: 153.375 },
  { name: 'Molendinar', lat: -27.973, lon: 153.36 },
  { name: 'Coomera', lat: -27.86, lon: 153.34 },
  { name: 'Carrara', lat: -28.02, lon: 153.36 },
  { name: 'Worongary', lat: -28.05, lon: 153.33 },
  { name: 'Bonogin', lat: -28.11, lon: 153.34 },
  { name: 'Gilston', lat: -28.04, lon: 153.29 },
  { name: 'Advancetown', lat: -28.06, lon: 153.25 },
  { name: 'Palm Beach', lat: -28.115, lon: 153.458 },
  { name: 'Coolangatta', lat: -28.168, lon: 153.528, big: true },
  { name: 'Hope Island', lat: -27.87, lon: 153.37 },
];

/** Made-up local streets, only drawn when zoomed in close. Deterministic, roughly a suburban grid. */
const STEP = 0.0024; // about 250 m
const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};
const onLand = (lat: number, lon: number) => lon < (lat > -27.97 ? 153.39 : 153.42);

export function localStreets(minLat: number, maxLat: number, minLon: number, maxLon: number, max = 400): P[][] {
  const out: P[][] = [];
  const i0 = Math.floor(minLat / STEP) - 1, i1 = Math.ceil(maxLat / STEP) + 1;
  const j0 = Math.floor(minLon / STEP) - 1, j1 = Math.ceil(maxLon / STEP) + 1;
  if ((i1 - i0) * (j1 - j0) > max) return out;
  const node = (i: number, j: number): P => [i * STEP + (hash(i, j) - 0.5) * STEP * 0.35, j * STEP + (hash(j, i) - 0.5) * STEP * 0.35];
  for (let i = i0; i < i1; i++) {
    for (let j = j0; j < j1; j++) {
      const a = node(i, j);
      if (!onLand(a[0], a[1])) continue;
      const r = hash(i * 7 + 1, j * 13 + 3);
      if (r > 0.18) {
        const b = node(i + 1, j);
        if (onLand(b[0], b[1])) out.push([a, b]);
      }
      if (r < 0.82) {
        const b = node(i, j + 1);
        if (onLand(b[0], b[1])) out.push([a, b]);
      }
    }
  }
  return out;
}
