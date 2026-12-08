import { useEffect, useRef, useState } from 'react';
import { distance } from '../../engine/geo';
import { PathPoint, RouteRow } from '../../engine/types';

export type MapProps = { rows: RouteRow[]; path: PathPoint[] };

export type Pin = { key: string; text: string; label: string; named: boolean; lat: number; lon: number };

export type Trip = { from: RouteRow; to: RouteRow; coords: { lat: number; lon: number }[]; metres: number };

/** Stops shown on the map. Repeat Home/Shed visits share one pin. */
export function pinsFor(rows: RouteRow[]): Pin[] {
  const pins: Pin[] = [];
  for (const r of rows) {
    if (r.kind === 'transit' || r.lat === undefined || r.lon === undefined) continue;
    const named = r.kind !== 'job';
    const dupe = pins.find((p) => p.text === r.pin && distance(p, { lat: r.lat!, lon: r.lon! }) < 200);
    if (dupe) continue;
    pins.push({ key: r.id, text: r.pin ?? '?', label: r.label, named, lat: r.lat, lon: r.lon });
  }
  return pins;
}

/** One trip per drive between stops, using the real ping trail. */
export function tripsFor(rows: RouteRow[], path: PathPoint[]): Trip[] {
  const stops = rows.filter((r) => r.kind !== 'transit' && r.lat !== undefined);
  const trips: Trip[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const mid = path
      .filter(([, , t]) => t >= (a.leave ?? Infinity) && t <= (b.arrive ?? -Infinity))
      .map(([lat, lon]) => ({ lat, lon }));
    const coords = [{ lat: a.lat!, lon: a.lon! }, ...mid, { lat: b.lat!, lon: b.lon! }];
    let metres = 0;
    for (let k = 1; k < coords.length; k++) metres += distance(coords[k - 1], coords[k]);
    trips.push({ from: a, to: b, coords, metres });
  }
  return trips;
}

/** Flight time scales with distance: 2.2 s short hop up to ~4.6 s for the longest. */
export function flightMs(metres: number, longest: number) {
  if (longest <= 0) return 2200;
  return 2200 + 2400 * Math.min(1, metres / longest);
}

export const PAUSE_MS = 1700;

/**
 * Replay state. step = index of the trip being flown (-1 = at the first stop).
 * Nothing auto-plays.
 */
export function useReplay(trips: Trip[]) {
  const [step, setStep] = useState<number | null>(null);
  const [arrived, setArrived] = useState(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const stop = () => {
    clear();
    setStep(null);
  };

  /** from = trip already arrived at (-1 = sitting at the first stop). */
  const playFrom = (from: number) => {
    clear();
    const longest = Math.max(0, ...trips.map((t) => t.metres));
    let t = 0;
    setStep(from);
    setArrived(true);
    for (let i = from + 1; i < trips.length; i++) {
      const at = t + PAUSE_MS;
      timers.current.push(
        setTimeout(() => {
          setStep(i);
          setArrived(false);
        }, at),
      );
      const fly = flightMs(trips[i].metres, longest);
      timers.current.push(setTimeout(() => setArrived(true), at + fly));
      t = at + fly;
    }
  };

  useEffect(() => clear, []);

  /** The stop the label shows: null while flying. */
  const current = (stops: RouteRow[]): RouteRow | null => {
    if (step === null) return null;
    if (step < 0) return stops[0] ?? null;
    return arrived ? trips[step]?.to ?? null : null;
  };

  return {
    current,
    step,
    arrived,
    playing: step !== null,
    start: () => playFrom(-1),
    jumpTo: (tripIndex: number) => playFrom(tripIndex),
    stop,
  };
}

/** Job sites in time order, for the "Draw, then sweep" route line. */
export function jobsFor(rows: RouteRow[]): RouteRow[] {
  return rows.filter((r) => r.kind === 'job' && r.lat !== undefined && r.lon !== undefined);
}
