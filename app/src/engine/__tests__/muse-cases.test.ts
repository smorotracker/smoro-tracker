import { computeDay, DayInput } from '../day';
import { LatLon } from '../geo';
import { at, MIN } from '../time';
import { Ping, Place } from '../types';

// Real-world cases taken from the Muse tracker (codie's working web tracker).
// Two of them close the day too early in Muse; Smoro must not.

const TUE = '2026-12-08';
const p = (dLatKm: number, dLonKm: number): LatLon => ({ lat: -27.5 + dLatKm / 111, lon: 153 + dLonKm / 98.5 });
const HOME = p(0, 0);
const JOB_A = p(10, 8);
const JOB_B = p(2, 12);
const CAFE = p(9, 6);
const places: Place[] = [{ id: 'home', name: 'Home', kind: 'home', radius: 100, ...HOME }];
const hm = (s: string) => at(TUE, Number(s.slice(0, 2)), Number(s.slice(3, 5)));

/** A ping every `every` minutes at each stay, and every minute while driving between them. */
function pings(stays: [LatLon, string, string, number?][]): Ping[] {
  const out: Ping[] = [];
  stays.forEach(([w, from, to, every = 10], i) => {
    for (let t = hm(from); t < hm(to); t += every * MIN) out.push({ t, ...w });
    const next = stays[i + 1];
    if (next) {
      const t1 = hm(to);
      const steps = Math.max(1, Math.round((hm(next[1]) - t1) / MIN) - 1);
      for (let k = 1; k <= steps; k++) {
        const f = k / (steps + 1);
        out.push({ t: t1 + k * MIN, lat: w.lat + (next[0].lat - w.lat) * f, lon: w.lon + (next[0].lon - w.lon) * f });
      }
    }
  });
  return out;
}
const run = (stays: [LatLon, string, string, number?][], now: string, extra: Partial<DayInput> = {}) =>
  computeDay({ day: TUE, pings: pings(stays), places, now: hm(now), ...extra });

describe('Muse case: lunch run home (Muse closes the day at lunch)', () => {
  const stays: [LatLon, string, string, number?][] = [
    [HOME, '00:05', '05:50'],
    [JOB_A, '06:20', '12:00'],
    [HOME, '12:20', '12:50'],
    [JOB_A, '13:10', '15:30'],
    [HOME, '16:00', '23:50'],
  ];
  it('does not close while home at lunch', () => {
    const r = run(stays.slice(0, 3), '12:40');
    expect(r.closeable).toBe(false);
    expect(r.status).not.toBe('closed');
  });
  it('finishes when he leaves the job in the arvo, not before lunch', () => {
    const r = run(stays, '17:00');
    expect(Math.abs((r.shift?.finish.final ?? 0) - hm('15:30'))).toBeLessThanOrEqual(2 * MIN);
  });
});

describe('Muse case: driving between jobs after midday (Muse closes the day on the road)', () => {
  const stays: [LatLon, string, string, number?][] = [
    [HOME, '00:05', '05:50'],
    [JOB_A, '06:20', '12:30'],
    [JOB_B, '13:30', '15:00'],
  ];
  it('stays open while on the road', () => {
    const r = run(stays.slice(0, 2).concat([[CAFE, '12:45', '12:55']]), '12:56');
    expect(r.closeable).toBe(false);
  });
});

describe("Muse case: codie's Runaway Bay day (4 Dec, long silent gap on site)", () => {
  // Pings stop at 11:55 while still on site; next seen on the road at 3:20 pm, home 3:50.
  const ps: Ping[] = [
    ...pings([
      [HOME, '00:05', '05:50'],
      [JOB_A, '06:20', '11:56'],
    ]).filter((x) => x.t < hm('11:56')),
    ...pings([
      [JOB_A, '15:19', '15:20'],
      [HOME, '15:50', '23:50'],
    ]).filter((x) => x.t > hm('15:19')),
  ];
  const r = computeDay({ day: TUE, pings: ps, places, now: hm('17:00') });
  it('does not clock off at the last report from site (11:55)', () => {
    expect(r.shift?.finish.final ?? 0).toBeGreaterThan(hm('12:30'));
  });
  it('flags the finish as needing a check', () => {
    expect(r.shift?.finishEstimated).toBe(true);
  });
});

describe('Muse case: one ping is a moment, not a stay', () => {
  it('a single ping at a site never starts the day', () => {
    const ps: Ping[] = [
      ...pings([[HOME, '00:05', '06:00']]),
      { t: hm('06:30'), ...JOB_A },
      ...pings([[HOME, '07:00', '12:00']]),
    ];
    const r = computeDay({ day: TUE, pings: ps, places, now: hm('12:00') });
    expect(r.shift).toBeNull();
  });
});

describe('Muse idea: fuzzy GPS fixes are ignored', () => {
  it('a 1 km cell-tower fix at a site never starts the day', () => {
    const ps: Ping[] = [
      ...pings([[HOME, '00:05', '06:00']]),
      ...[0, 10, 20, 30, 40].map((m) => ({ t: hm('06:30') + m * MIN, ...JOB_A, acc: 1000 })),
      ...pings([[HOME, '07:20', '12:00']]),
    ];
    const r = computeDay({ day: TUE, pings: ps, places, now: hm('12:00') });
    expect(r.shift).toBeNull();
  });
});
