import { at, type LocationEvent, type SavedPlace } from '../engine';

// A made-up day for testing without a phone. Points are invented, not real addresses.
export const demoPlaces: SavedPlace[] = [
  { id: 'demo-home', name: 'Home', kind: 'home', lat: -27.5, lon: 153.0, radius: 150 },
  { id: 'demo-shed', name: 'The Shed', kind: 'shed', lat: -27.47, lon: 153.03, radius: 150 },
  { id: 'demo-lh', name: 'L&H', kind: 'wholesaler', lat: -27.44, lon: 153.04, radius: 60 },
];

/** Builds a drive as a line of pings between two points, one every 2 minutes. */
function drive(date: string, from: [number, number], to: [number, number], start: string, minutes: number): LocationEvent[] {
  const t0 = at(date, start);
  const n = Math.max(1, Math.floor(minutes / 2));
  return Array.from({ length: n }, (_, i) => {
    const f = (i + 1) / (n + 1);
    return {
      t: t0 + (i + 1) * 120000,
      lat: from[0] + (to[0] - from[0]) * f,
      lon: from[1] + (to[1] - from[1]) * f,
      kind: 'ping' as const,
    };
  });
}

export function demoEvents(date: string): LocationEvent[] {
  const home: [number, number] = [-27.5, 153.0];
  const shed: [number, number] = [-27.47, 153.03];
  const lh: [number, number] = [-27.44, 153.04];
  const job1: [number, number] = [-27.42, 153.07];
  const job2: [number, number] = [-27.39, 153.02];
  const ev = (t: string, p: [number, number], kind: LocationEvent['kind'] = 'ping', placeId?: string): LocationEvent => ({
    t: at(date, t),
    lat: p[0],
    lon: p[1],
    kind,
    placeId,
  });
  return [
    ev('05:40', home),
    ...drive(date, home, shed, '05:45', 10),
    ev('05:58', shed, 'enter', 'demo-shed'),
    ev('06:20', shed, 'exit', 'demo-shed'),
    ...drive(date, shed, lh, '06:20', 8),
    ev('06:30', lh, 'arrive'),
    ev('06:45', lh, 'leave'),
    ...drive(date, lh, job1, '06:45', 10),
    ev('06:57', job1, 'arrive'),
    ev('11:30', job1, 'leave'),
    ...drive(date, job1, job2, '11:30', 12),
    ev('11:44', job2, 'arrive'),
    ev('15:05', job2, 'leave'),
    ...drive(date, job2, home, '15:05', 18),
    ev('15:25', home, 'enter', 'demo-home'),
  ];
}
