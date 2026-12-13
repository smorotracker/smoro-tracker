// Stops added by holding on the map (codie, 13 Dec 2026).
import { computeDay, withAddedStops } from '../day';
import { demoPlaces } from '../demo';
import { at } from '../time';
import { Ping } from '../types';
import { addStopOverrides, removeStopOverrides } from '../../services/clock';

jest.mock('expo-notifications', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const DAY = '2026-12-09';
const home = demoPlaces.find((p) => p.kind === 'home')!;
const shed = demoPlaces.find((p) => p.kind === 'shed')!;
const pin = { lat: shed.lat + 0.03, lon: shed.lon + 0.02 }; // a job ~3.6 km away
const ping = (m: number, p: { lat: number; lon: number }): Ping => ({ t: at(DAY, 0, m), lat: p.lat, lon: p.lon, acc: 10 });

function day(): Ping[] {
  const ps: Ping[] = [ping(5 * 60 + 30, home)];
  for (let m = 6 * 60; m <= 14 * 60; m += 5) ps.push(ping(m, shed));
  ps.push(ping(14 * 60 + 30, home));
  return ps;
}
const run = (o = {}) => computeDay({ day: DAY, pings: day(), places: demoPlaces, now: at(DAY, 20, 0), overrides: o });

describe('added stops', () => {
  it('a stop added on the map shows as a job at its times', () => {
    const o = addStopOverrides({}, { ...pin, arrive: at(DAY, 10, 0), leave: at(DAY, 11, 0) })!;
    const job = run(o).rows.find((r) => r.kind === 'job')!;
    expect(job).toBeDefined();
    expect(job.arrive).toBe(at(DAY, 10, 0));
    expect(job.leave).toBe(at(DAY, 11, 0));
    expect(run().rows.some((r) => r.kind === 'job')).toBe(false);
  });

  it('readings inside the added times are replaced, outside kept', () => {
    const out = withAddedStops(day(), [{ ...pin, arrive: at(DAY, 10, 0), leave: at(DAY, 10, 10) }]);
    expect(out.filter((p) => p.lat === pin.lat)).toHaveLength(6); // 10:00, :02, :04, :06, :08, :10
    expect(out.some((p) => p.lat === shed.lat && p.t === at(DAY, 10, 5))).toBe(false);
    expect(out.some((p) => p.lat === shed.lat && p.t === at(DAY, 9, 55))).toBe(true);
  });

  it('bad times are refused; overlapping stops replace; remove takes it away', () => {
    expect(addStopOverrides({}, { ...pin, arrive: at(DAY, 10, 0), leave: at(DAY, 10, 0) })).toBeNull();
    let o = addStopOverrides({}, { ...pin, arrive: at(DAY, 10, 0), leave: at(DAY, 11, 0) })!;
    o = addStopOverrides(o, { ...pin, arrive: at(DAY, 10, 30), leave: at(DAY, 11, 30) })!;
    expect(o.addedStops).toHaveLength(1);
    o = removeStopOverrides(o, at(DAY, 10, 30));
    expect(o.addedStops).toEqual([]);
  });
});
