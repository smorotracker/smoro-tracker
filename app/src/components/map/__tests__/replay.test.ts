import { RouteRow } from '../../../engine/types';
import {
  flightMs,
  hasDip,
  labelBox,
  labelWidth,
  PAUSE_MS,
  pinsFor,
  placeLabels,
  replayPlan,
  stopsFor,
  tripLook,
  tripsFor,
} from '../shared';

const row = (id: string, kind: RouteRow['kind'], label: string, pin: string | undefined, lat: number, lon: number, arrive: number, leave: number): RouteRow => ({
  id, kind, label, pin, lat, lon, arrive, leave, minutes: (leave - arrive) / 60000,
});
const T = (h: number) => Date.UTC(2026, 11, 10, h - 10);

// Home -> Shed -> job 1 -> Home (lunch) -> job 2 -> Shed -> Home
const rows: RouteRow[] = [
  row('h1', 'home', 'Home', 'H', -27.5, 153.0, T(5), T(6)),
  { id: 't1', kind: 'transit', label: 'Transit', minutes: 10 },
  row('s1', 'shed', 'Shed', 'S', -27.45, 153.02, T(6.2), T(7)),
  row('j1', 'job', '1st job', '1', -27.4, 153.05, T(7.3), T(11)),
  row('h2', 'home', 'Home', 'H', -27.50005, 153.00005, T(11.3), T(12)),
  row('j2', 'job', '2nd job', '2', -27.3, 153.1, T(12.5), T(15)),
  row('s2', 'shed', 'Shed', 'S', -27.45, 153.02, T(15.5), T(16)),
  row('h3', 'home', 'Home', 'H', -27.5, 153.0, T(16.3), T(20)),
];

describe('pins', () => {
  it('shows ONE pin for repeat visits to Home and Shed, numbered pins for jobs', () => {
    const pins = pinsFor(rows);
    expect(pins.map((p) => p.text)).toEqual(['H', 'S', '1', '2']);
    expect(pins.filter((p) => p.named).map((p) => p.label)).toEqual(['Home', 'Shed']);
  });
  it('replay still visits every repeat stop, transit stays off', () => {
    expect(stopsFor(rows).map((r) => r.id)).toEqual(['h1', 's1', 'j1', 'h2', 'j2', 's2', 'h3']);
  });
});

describe('replay plan', () => {
  const trips = tripsFor(rows, []);
  const plan = replayPlan(trips);

  it('starts on the whole day, flies to the first stop, then stop to stop, then ends zoomed out', () => {
    expect(plan[0].state.phase).toBe('overview');
    expect(plan[1].state).toMatchObject({ phase: 'fly', step: -1 });
    expect(plan[2].state).toMatchObject({ phase: 'stop', step: -1 });
    const flights = plan.filter((p) => p.state.phase === 'fly').map((p) => p.state.step);
    expect(flights).toEqual([-1, 0, 1, 2, 3, 4, 5]);
    expect(plan[plan.length - 1].state).toMatchObject({ phase: 'end', step: 5 });
  });

  it('pauses 1.8 s at each stop', () => {
    for (let i = 0; i < plan.length - 1; i++) {
      if (plan[i].state.phase === 'stop') expect(plan[i + 1].at - plan[i].at).toBe(PAUSE_MS);
    }
  });

  it('flight time 2.2 s short, up to 4.6 s long', () => {
    expect(flightMs(0, 1000)).toBe(2200);
    expect(flightMs(1000, 1000)).toBe(4600);
    for (const p of plan.filter((x) => x.state.phase === 'fly' && x.state.step >= 0)) {
      expect(p.state.flyMs).toBeGreaterThanOrEqual(2200);
      expect(p.state.flyMs).toBeLessThanOrEqual(4600);
    }
  });

  it('no zoom dip on the first flight or the final return flight', () => {
    expect(hasDip(-1, trips)).toBe(false);
    expect(hasDip(0, trips)).toBe(true);
    expect(hasDip(trips.length - 1, trips)).toBe(false);
  });

  it('jumping to a stop carries on from there', () => {
    const from = replayPlan(trips, 3 - 1); // stop index 3 = Home at lunch
    expect(from[0].state).toMatchObject({ phase: 'stop', step: 2 });
    expect(from.filter((p) => p.state.phase === 'fly').map((p) => p.state.step)).toEqual([3, 4, 5]);
  });

  it('lines: current strong, done faded, not done hidden; end = last trip strong', () => {
    const fly2 = { phase: 'fly' as const, step: 2, flyMs: 3000 };
    expect([0, 1, 2, 3].map((i) => tripLook(i, fly2))).toEqual(['faded', 'faded', 'strong', 'hidden']);
    const end = { phase: 'end' as const, step: 5, flyMs: 0 };
    expect([0, 4, 5].map((i) => tripLook(i, end))).toEqual(['faded', 'faded', 'strong']);
    expect(tripLook(0, null)).toBe('hidden');
  });
});

describe('name labels', () => {
  const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("don't overlap when two places sit side by side", () => {
    const labels = [
      { key: 'a', x: 100, y: 100, text: 'Home' },
      { key: 'b', x: 150, y: 100, text: 'L&H Wholesale' },
    ];
    const sides = placeLabels(labels, labels.map((l) => ({ ...l, r: 9 })), 340, 260);
    const boxes = labels.map((l) => labelBox(l.x, l.y, labelWidth(l.text), sides[l.key]));
    expect(overlaps(boxes[0], boxes[1])).toBe(false);
  });

  it('flips left at the right edge of the map', () => {
    const sides = placeLabels([{ key: 'a', x: 320, y: 100, text: 'Shed' }], [], 340, 260);
    expect(sides.a).toBe('left');
  });
});
