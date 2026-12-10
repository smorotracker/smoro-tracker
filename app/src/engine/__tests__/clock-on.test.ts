// Clocking on and off by hand (codie, 10 Dec 2026): your times win; GPS only reminds.
import { computeDay, freeze } from '../day';
import { demoPlaces } from '../demo';
import { at } from '../time';
import { Overrides, Ping } from '../types';

const DAY = '2026-12-09';
const shed = demoPlaces.find((p) => p.kind === 'shed')!;
const home = demoPlaces.find((p) => p.kind === 'home')!;
const ping = (h: number, m: number, p: { lat: number; lon: number }): Ping => ({ t: at(DAY, h, m), lat: p.lat, lon: p.lon, acc: 10 });
const workDay = (): Ping[] => {
  const ps: Ping[] = [ping(5, 30, home)];
  for (let m = 6 * 60; m <= 14 * 60; m += 10) ps.push(ping(0, m, shed));
  ps.push(ping(14, 40, home));
  return ps;
};
const on = (h: number, m: number): Overrides => ({ start: { value: at(DAY, h, m), autoAtEdit: at(DAY, h, m), at: at(DAY, h, m) }, open: { at: at(DAY, h, m) } });

describe('clock on by hand', () => {
  it('starts a shift with no GPS at all (clock-on-only mode)', () => {
    const r = computeDay({ day: DAY, pings: [], places: [], now: at(DAY, 9, 0), overrides: on(7, 0) });
    expect(r.shift?.start.final).toBe(at(DAY, 7, 0));
    expect(r.shift?.finish.final).toBeNull();
    expect(r.clockedOn).toBe(true);
    expect(r.paidMins).toBe(120);
  });

  it('stays clocked on even after GPS sees you leave, and flags it for a reminder', () => {
    const r = computeDay({ day: DAY, pings: workDay(), places: demoPlaces, now: at(DAY, 16, 0), overrides: on(6, 30) });
    expect(r.shift?.start.final).toBe(at(DAY, 6, 30)); // your clock-on wins over GPS's 6:00
    expect(r.shift?.finish.final).toBeNull();
    expect(r.status).toBe('open');
    expect(r.leftWhileOn).toBeDefined();
    expect(r.askEarlyHome).toBe(false);
  });

  it('clocking off sets the finish and ends the shift', () => {
    const o = on(6, 30);
    delete o.open;
    o.finish = { value: at(DAY, 15, 0), autoAtEdit: at(DAY, 14, 30), at: at(DAY, 15, 0) };
    const r = computeDay({ day: DAY, pings: workDay(), places: demoPlaces, now: at(DAY, 16, 0), overrides: o });
    expect(r.shift?.finish.final).toBe(at(DAY, 15, 0));
    expect(r.clockedOn).toBeUndefined();
    expect(r.paidMins).toBe(8 * 60 + 30 - 30); // 6:30 to 3:00, minus lunch
  });

  it('a forgotten clock-off lets the day close at the day closer', () => {
    const input = { day: DAY, pings: workDay(), places: demoPlaces, now: at(DAY, 22, 0), overrides: on(6, 30) };
    const open = computeDay(input);
    expect(open.closeable).toBe(true);
  });

  it('forgot to clock off with no GPS: closed day counts 0 h and needs verifying, never 15 h', () => {
    
    const input = { day: DAY, pings: [], places: [], now: at(DAY, 22, 0), overrides: on(7, 0) };
    const r = computeDay({ ...input, frozen: freeze(input) });
    expect(r.paidMins).toBe(0);
    expect(r.shift?.finishEstimated).toBe(true);
  });

  it('closed day after forgetting: uses the GPS leaving time, marked needs verifying', () => {
    
    const input = { day: DAY, pings: workDay(), places: demoPlaces, now: at(DAY, 22, 0), overrides: on(6, 30) };
    const r = computeDay({ ...input, frozen: freeze(input) });
    expect(r.shift?.finish.final).not.toBeNull();
    expect(r.shift?.finishEstimated).toBe(true);
    expect(r.paidMins).toBeGreaterThan(6 * 60);
    expect(r.paidMins).toBeLessThan(9 * 60);
  });
});
