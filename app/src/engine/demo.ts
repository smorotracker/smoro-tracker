import { distance, LatLon } from './geo';
import { at, dayStart, DAY_MS, isWeekday, MIN } from './time';
import { Ping, Place } from './types';

// Made-up sample pings so the app can be tried without real tracking.
// Locations are random spots around Brisbane, not real addresses.

const BASE = { lat: -27.47, lon: 153.02 };
const off = (dLatKm: number, dLonKm: number): LatLon => ({
  lat: BASE.lat + dLatKm / 111,
  lon: BASE.lon + dLonKm / 98.5,
});

export const demoPlaces: Place[] = [
  { id: 'home', name: 'Home', kind: 'home', radius: 100, ...off(-9, -6) },
  { id: 'shed', name: 'Shed', kind: 'shed', radius: 100, ...off(-5, -1) },
  { id: 'lh', name: 'L&H', kind: 'wholesaler', radius: 60, ...off(2, 4) },
  { id: 'haymans', name: 'Haymans', kind: 'wholesaler', radius: 60, ...off(-2, 7) },
];

function rng(seedStr: string) {
  let s = 0;
  for (const c of seedStr) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

type Leg = { to: LatLon; stayMins: number; quiet?: boolean };

/** Pings for one demo day, up to `now`. */
export function demoPings(day: string, now: number): Ping[] {
  const r = rng(day);
  const place = (id: string) => demoPlaces.find((p) => p.id === id)!;
  const home = place('home');
  const pings: Ping[] = [];
  const push = (t: number, p: LatLon) => {
    if (t <= now) pings.push({ t, lat: p.lat, lon: p.lon, acc: 10 });
  };

  // Overnight at home.
  push(dayStart(day) + 5 * MIN, home);
  if (!isWeekday(day)) {
    push(at(day, 9, Math.floor(r() * 50)), home);
    return pings;
  }

  const job = () => off(-12 + r() * 24, -10 + r() * 22);
  const legs: Leg[] = [];
  // Some mornings: a short stop on the way (picking up gear) -> "Start earlier?"
  const gearStop = (r() * 7919) % 1 < 0.45;
  if (gearStop) legs.push({ to: off(-8, 2), stayMins: 12 + Math.floor(r() * 10) });
  legs.push({ to: place('shed'), stayMins: 15 + Math.floor(r() * 20) });
  legs.push({ to: job(), stayMins: 180 + Math.floor(r() * 60) });
  if (r() < 0.6) legs.push({ to: place(r() < 0.5 ? 'lh' : 'haymans'), stayMins: 12 + Math.floor(r() * 15) });
  legs.push({ to: job(), stayMins: 120 + Math.floor(r() * 90), quiet: r() < 0.2 });
  if (r() < 0.3) legs.push({ to: off(-7, -3), stayMins: 6 }); // servo
  legs.push({ to: home, stayMins: 600 });

  let t = at(day, 5, 45 + Math.floor(r() * 25));
  let pos: LatLon = home;
  for (const leg of legs) {
    // drive: a ping every ~400 m at ~45 km/h
    const d = distance(pos, leg.to);
    const steps = Math.max(1, Math.round(d / 400));
    const stepMs = (400 / (45 / 3.6)) * 1000;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      t += stepMs;
      push(t, { lat: pos.lat + (leg.to.lat - pos.lat) * f, lon: pos.lon + (leg.to.lon - pos.lon) * f });
    }
    pos = leg.to;
    // stay: arrival ping, then the odd ping while walking around site
    const stayEnd = t + leg.stayMins * MIN;
    for (let s = t + 40 * MIN; s < stayEnd - 10 * MIN; s += (40 + r() * 40) * MIN) {
      push(s, { lat: pos.lat + (r() - 0.5) * 0.0004, lon: pos.lon + (r() - 0.5) * 0.0004 });
    }
    t = stayEnd;
    if (leg.quiet) {
      // Phone sat still and the fence missed the exit: finish will say "needs verifying".
      t += 25 * MIN;
    } else if (t <= now && t < dayStart(day) + DAY_MS) {
      // The "here" fence fires when leaving: exact leaving time.
      pings.push({ t, lat: pos.lat, lon: pos.lon, kind: 'exit', region: 'here' });
    }
    if (t > dayStart(day) + DAY_MS) break;
  }
  return pings.filter((p) => p.t < dayStart(day) + DAY_MS);
}
