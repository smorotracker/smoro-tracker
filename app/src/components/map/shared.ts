// Map logic shared by the iPhone map (MapCard.native.tsx) and the web preview (MapCard.tsx).
// Replay Day spec: codie, 10 Dec 2026. Display only: nothing here changes hours, stops or shifts.
import { useEffect, useRef, useState } from 'react';
import { distance } from '../../engine/geo';
import { PathPoint, RouteRow } from '../../engine/types';

export type MapProps = { rows: RouteRow[]; path: PathPoint[] };

/** A pin on the map. Jobs show their number only; places show a name label. */
export type Pin = { key: string; text: string; label: string; named: boolean; lat: number; lon: number };

export type Trip = { from: RouteRow; to: RouteRow; coords: { lat: number; lon: number }[]; metres: number };

/** Replay line colours (codie's spec). */
export const TRIP_COLOUR = '#0284C7';
export const TRIP_FADED = 'rgba(2,132,199,0.28)';

/** Esri World Light Gray Base, no reference overlay. Note the z/y/x order. */
export const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
export const TILE_CREDIT = 'Esri, HERE, Garmin, © OpenStreetMap contributors';

/** Stops shown on the map, all the time. Repeat visits to the same place share ONE pin. */
export function pinsFor(rows: RouteRow[]): Pin[] {
  const pins: Pin[] = [];
  for (const r of rows) {
    if (r.kind === 'transit' || r.lat === undefined || r.lon === undefined) continue;
    const named = r.kind !== 'job';
    const text = r.pin ?? '?';
    const dupe = pins.find((p) => p.text === text && p.named === named && distance(p, { lat: r.lat!, lon: r.lon! }) < 200);
    if (dupe) continue;
    pins.push({ key: r.id, text, label: r.label, named, lat: r.lat, lon: r.lon });
  }
  return pins;
}

/** Every stop in Today's route order (repeat visits included: replay flies back each time). */
export function stopsFor(rows: RouteRow[]): RouteRow[] {
  return rows.filter((r) => r.kind !== 'transit' && r.lat !== undefined && r.lon !== undefined);
}

/** One trip per drive between stops, using the real ping trail. */
export function tripsFor(rows: RouteRow[], path: PathPoint[]): Trip[] {
  const stops = stopsFor(rows);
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

// ---- Timing (codie's spec) ----
export const PAUSE_MS = 1800; // at each stop
export const OVERVIEW_MS = 700; // whole day shown before the first flight
export const FIRST_FLIGHT_MS = 2200;
export const END_ZOOM_MS = 1600; // back out to the whole day

/** Flight time scales with distance: 2.2 s for a short hop, up to 4.6 s for the longest trip. */
export function flightMs(metres: number, longest: number) {
  if (longest <= 0) return 2200;
  return Math.round(2200 + 2400 * Math.min(1, metres / longest));
}

/** The first flight and the final return flight go straight; the others zoom out a bit on the way. */
export function hasDip(tripIndex: number, trips: Trip[]) {
  return tripIndex >= 0 && tripIndex < trips.length - 1;
}

/**
 * What the replay is doing:
 * - overview: zoomed out on the whole day, about to fly to the first stop
 * - fly: flying trip `step` (step -1 = the first flight, from the overview to the first stop)
 * - stop: arrived at the end of trip `step` (step -1 = the first stop), chip showing
 * - end: zoomed back out; all lines faded except the last trip
 */
export type Phase = 'overview' | 'fly' | 'stop' | 'end';
export type ReplayState = { phase: Phase; step: number; flyMs: number };

/** The whole replay as a timed list of states, starting at trip `from` already arrived (-2 = from the start). */
export function replayPlan(trips: Trip[], from = -2): { at: number; state: ReplayState }[] {
  const longest = Math.max(0, ...trips.map((t) => t.metres));
  const out: { at: number; state: ReplayState }[] = [];
  let t = 0;
  if (from === -2) {
    out.push({ at: 0, state: { phase: 'overview', step: -1, flyMs: 0 } });
    t = OVERVIEW_MS;
    out.push({ at: t, state: { phase: 'fly', step: -1, flyMs: FIRST_FLIGHT_MS } });
    t += FIRST_FLIGHT_MS;
    from = -1;
  }
  out.push({ at: t, state: { phase: 'stop', step: from, flyMs: 0 } });
  for (let i = from + 1; i < trips.length; i++) {
    t += PAUSE_MS;
    const fly = flightMs(trips[i].metres, longest);
    out.push({ at: t, state: { phase: 'fly', step: i, flyMs: fly } });
    t += fly;
    out.push({ at: t, state: { phase: 'stop', step: i, flyMs: 0 } });
  }
  t += PAUSE_MS;
  out.push({ at: t, state: { phase: 'end', step: Math.max(trips.length - 1, -1), flyMs: END_ZOOM_MS } });
  return out;
}

/** How each trip's line looks: current full strength, done faded, not done hidden. At the end: last trip strong. */
export function tripLook(i: number, s: ReplayState | null): 'strong' | 'faded' | 'hidden' {
  if (!s || s.phase === 'overview') return 'hidden';
  if (s.phase === 'end') return i === s.step ? 'strong' : 'faded';
  if (i < s.step) return 'faded';
  if (i === s.step) return 'strong';
  return 'hidden';
}

/** Replay. Nothing auto-plays: it starts only when Play is tapped. */
export function useReplay(trips: Trip[]) {
  const [state, setState] = useState<ReplayState | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const run = (from: number) => {
    clear();
    for (const { at, state: s } of replayPlan(trips, from)) {
      if (at === 0) setState(s);
      else timers.current.push(setTimeout(() => setState(s), at));
    }
  };
  useEffect(() => clear, []);

  /** The stop the chip shows: only while stopped there. */
  const current = (stops: RouteRow[]): RouteRow | null => {
    if (!state || state.phase !== 'stop') return null;
    return state.step < 0 ? stops[0] ?? null : trips[state.step]?.to ?? null;
  };

  return {
    state,
    current,
    playing: state !== null,
    start: () => run(-2),
    /** Jump to a stop (index in stopsFor order) and carry on from there. */
    jumpToStop: (stopIndex: number) => run(stopIndex - 1),
    stop: () => {
      clear();
      setState(null);
    },
  };
}

// ---- Name labels that don't overlap ----
export type Side = 'right' | 'left' | 'above' | 'below';
export type Box = { x: number; y: number; w: number; h: number };
export const LABEL_FONT = 14;
export const LABEL_H = 20;
export const DOT = 18;
const GAP = 6;

/** Rough text width for the label font (bold-ish sans). Good enough to keep labels apart. */
export const labelWidth = (text: string) => Math.ceil(text.length * LABEL_FONT * 0.6) + 4;

export function labelBox(x: number, y: number, w: number, side: Side): Box {
  const r = DOT / 2 + GAP;
  if (side === 'right') return { x: x + r, y: y - LABEL_H / 2, w, h: LABEL_H };
  if (side === 'left') return { x: x - r - w, y: y - LABEL_H / 2, w, h: LABEL_H };
  if (side === 'above') return { x: x - w / 2, y: y - r - LABEL_H, w, h: LABEL_H };
  return { x: x - w / 2, y: y + r, w, h: LABEL_H };
}

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Pick a side for each name label so labels don't overlap each other, pins, or the map edge.
 * Greedy, in the given order. `pins` are all pin centres (with radius) the labels must avoid.
 */
export function placeLabels(
  labels: { key: string; x: number; y: number; text: string }[],
  pins: { x: number; y: number; r: number }[],
  width: number,
  height: number,
): Record<string, Side> {
  const placed: Box[] = [];
  const out: Record<string, Side> = {};
  const pinBoxes = pins.map((p) => ({ x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 }));
  for (const l of labels) {
    const w = labelWidth(l.text);
    let best: Side = 'right';
    let bestCost = Infinity;
    (['right', 'left', 'above', 'below'] as Side[]).forEach((side, order) => {
      const b = labelBox(l.x, l.y, w, side);
      let cost = order * 0.5; // prefer right, then left
      for (const p of placed) cost += overlap(b, p) * 4;
      for (const p of pinBoxes) cost += overlap(b, p) * 2;
      const outX = Math.max(0, -b.x) + Math.max(0, b.x + b.w - width);
      const outY = Math.max(0, -b.y) + Math.max(0, b.y + b.h - height);
      cost += (outX * b.h + outY * b.w) * 3;
      if (cost < bestCost) {
        bestCost = cost;
        best = side;
      }
    });
    out[l.key] = best;
    placed.push(labelBox(l.x, l.y, w, best));
  }
  return out;
}
