// Breaks (codie, 11 Dec 2026): usual length off long days, spotted break stops, hand breaks.
import { setBreaks } from '../breaks';
import { computeDay, freeze } from '../day';
import { demoPlaces } from '../demo';
import { hoursCheck } from '../hoursCheck';
import { at } from '../time';
import { Overrides, Ping } from '../types';
import { breakAddOverrides, breakEndOverrides, breakRemoveOverrides, breakStartOverrides } from '../../services/clock';

jest.mock('expo-notifications', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const DAY = '2026-12-09'; // a Wednesday
const home = demoPlaces.find((p) => p.kind === 'home')!;
const shed = demoPlaces.find((p) => p.kind === 'shed')!;
const jobA = { lat: shed.lat + 0.03, lon: shed.lon + 0.02 }; // ~3.6 km from the shed
const cafe = { lat: shed.lat + 0.05, lon: shed.lon - 0.03 }; // nowhere near a job
const jobB = { lat: shed.lat - 0.04, lon: shed.lon + 0.04 };

const ping = (h: number, m: number, p: { lat: number; lon: number }): Ping => ({ t: at(DAY, h, m), lat: p.lat, lon: p.lon, acc: 10 });
const stay = (out: Ping[], p: { lat: number; lon: number }, from: number, to: number) => {
  for (let m = from; m <= to; m += 5) out.push(ping(0, m, p));
};

/** Home → shed 6:00 → job A 7:00–12:00 → café (12:10–12:45 or as given) → job B → home. */
function day(breakFrom = 12 * 60 + 10, breakTo = 12 * 60 + 45): Ping[] {
  const ps: Ping[] = [ping(5, 30, home)];
  stay(ps, shed, 6 * 60, 6 * 60 + 40);
  stay(ps, jobA, 7 * 60, breakFrom - 10);
  stay(ps, cafe, breakFrom, breakTo);
  const end = Math.max(15 * 60, breakTo + 90);
  stay(ps, jobB, breakTo + 10, end);
  ps.push(ping(0, end + 30, home));
  return ps;
}
const run = (pings: Ping[], overrides?: Overrides, now = at(DAY, 20, 0)) => computeDay({ day: DAY, pings, places: demoPlaces, now, overrides });

afterEach(() => setBreaks(undefined));

describe('breaks', () => {
  it('a long day with no break seen takes your usual 30 min off', () => {
    const ps: Ping[] = [ping(5, 30, home)];
    stay(ps, shed, 6 * 60, 14 * 60);
    ps.push(ping(14, 30, home));
    const r = run(ps);
    expect(r.breaks).toEqual([]);
    expect(r.shift!.lunchMins.final).toBe(30);
  });

  it('a 35 min stop in your usual break time is logged as the break, at its real length', () => {
    const r = run(day());
    const row = r.rows.find((x) => x.kind === 'break')!;
    expect(row.breakState).toBe('auto');
    expect(row.label).toBe('Break');
    expect(r.breaks).toHaveLength(1);
    expect(r.shift!.lunchMins.final).toBeGreaterThanOrEqual(34);
    expect(r.shift!.lunchMins.final).toBeLessThanOrEqual(46);
    // jobs keep their numbers: the break never takes one
    expect(r.rows.filter((x) => x.kind === 'job').map((x) => x.label)).toEqual(['1st job', '2nd job']);
  });

  it('"Not a break" turns it back into a stop and the usual length applies', () => {
    const first = run(day());
    const id = first.rows.find((x) => x.kind === 'break')!.id;
    const r = run(day(), { breakAnswers: { [id]: 'no' } });
    expect(r.rows.find((x) => x.id === id)!.label).toBe('Stop');
    expect(r.breaks).toEqual([]);
    expect(r.shift!.lunchMins.final).toBe(30);
  });

  it('outside your usual time it asks, and only Yes takes it off', () => {
    const ps = day(14 * 60, 14 * 60 + 30); // 2:00–2:30 pm
    const asked = run(ps);
    expect(asked.breakAsks).toHaveLength(1);
    expect(asked.breaks).toEqual([]);
    expect(asked.shift!.lunchMins.final).toBe(30); // usual length until answered
    const yes = run(ps, { breakAnswers: { [asked.breakAsks[0].id]: 'yes' } });
    expect(yes.breakAsks).toHaveLength(0);
    expect(yes.breaks).toHaveLength(1);
    expect(yes.rows.find((x) => x.kind === 'break')!.breakState).toBe('yes');
  });

  it('never calls the last stop of the day a break, or a stop back at a job site', () => {
    const ps: Ping[] = [ping(5, 30, home)];
    stay(ps, jobA, 7 * 60, 11 * 60 + 50);
    stay(ps, cafe, 12 * 60, 12 * 60 + 30);
    ps.push(ping(13, 0, home)); // went home after the café: not a break between work
    expect(run(ps).rows.some((x) => x.kind === 'break')).toBe(false);
    const back: Ping[] = [ping(5, 30, home)];
    stay(back, jobA, 7 * 60, 11 * 60 + 50);
    stay(back, shed, 12 * 60, 12 * 60 + 5);
    stay(back, jobA, 12 * 60 + 15, 12 * 60 + 45); // back at job A for 30 min
    stay(back, jobB, 13 * 60, 15 * 60);
    back.push(ping(15, 30, home));
    expect(run(back).rows.some((x) => x.kind === 'break')).toBe(false);
  });

  it('switch off "Spot breaks": no break rows, the old job rules', () => {
    setBreaks({ detect: false });
    const r = run(day());
    expect(r.rows.some((x) => x.kind === 'break')).toBe(false);
    expect(r.rows.filter((x) => x.kind === 'job')).toHaveLength(3); // café is a job again (35 min)
  });

  it('switch off "Take it off long days": no break known = nothing comes off', () => {
    setBreaks({ autoDeduct: false, detect: false });
    const ps: Ping[] = [ping(5, 30, home)];
    stay(ps, shed, 6 * 60, 14 * 60);
    ps.push(ping(14, 30, home));
    expect(run(ps).shift!.lunchMins.final).toBe(0);
  });

  it('auto-deduct off: a break added after the fact comes off, and can be removed', () => {
    setBreaks({ autoDeduct: false, detect: false });
    const ps: Ping[] = [ping(5, 30, home)];
    stay(ps, shed, 6 * 60, 14 * 60);
    ps.push(ping(14, 30, home));
    const typed: Overrides = { lunchMins: { value: 15, autoAtEdit: 0, at: 0 } };
    expect(breakAddOverrides(typed, at(DAY, 12, 0), at(DAY, 12, 0))).toBeNull(); // no length
    let o = breakAddOverrides(typed, at(DAY, 12, 0), at(DAY, 12, 30))!;
    expect(o.lunchMins).toBeUndefined(); // the real break replaces a typed length
    const r = run(ps, o);
    expect(r.breaks).toHaveLength(1);
    expect(r.shift!.lunchMins.final).toBe(30);
    o = breakAddOverrides(o, at(DAY, 12, 15), at(DAY, 12, 45))!; // overlaps: replaces
    expect(o.breaks).toEqual([{ start: at(DAY, 12, 15), end: at(DAY, 12, 45) }]);
    o = breakRemoveOverrides(o, at(DAY, 12, 15));
    expect(run(ps, o).shift!.lunchMins.final).toBe(0);
  });

  it('paid breaks are shown but never come off', () => {
    setBreaks({ paid: true });
    const r = run(day());
    expect(r.breaks).toHaveLength(1);
    expect(r.shift!.lunchMins.final).toBe(0);
  });

  it('a hand break comes off at its real length and wins over a spotted one', () => {
    let o: Overrides = {};
    o = breakStartOverrides(o, at(DAY, 12, 5))!;
    expect(breakStartOverrides(o, at(DAY, 12, 6))).toBeNull(); // one at a time
    o = breakEndOverrides(o, at(DAY, 12, 50))!;
    const r = run(day(), o);
    expect(r.breaks).toHaveLength(1);
    expect(r.breaks[0].source).toBe('you');
    expect(r.shift!.lunchMins.final).toBe(45);
  });

  it('a hand break still going shows as on break, and stops the clock', () => {
    const o = breakStartOverrides({}, at(DAY, 12, 0))!;
    const r = run(day(), o, at(DAY, 12, 20));
    expect(r.onBreak?.start).toBe(at(DAY, 12, 0));
    expect(r.shift!.lunchMins.final).toBe(20);
  });

  it('a closed day keeps its break', () => {
    const input = { day: DAY, pings: day(), places: demoPlaces, now: at(DAY, 22, 0) };
    const r = computeDay({ ...input, frozen: freeze(input) });
    expect(r.breaks).toHaveLength(1);
  });

  it('Hours check flags two breaks and a long break', () => {
    let o: Overrides = breakStartOverrides({}, at(DAY, 9, 0))!;
    o = breakEndOverrides(o, at(DAY, 9, 15))!;
    o = breakStartOverrides(o, at(DAY, 12, 0))!;
    o = breakEndOverrides(o, at(DAY, 13, 0))!;
    const r = run(day(), o);
    const kinds = hoursCheck([r], '2026-12-10').findings.map((f) => f.kind);
    expect(kinds).toContain('twoBreaks');
    expect(kinds).toContain('longBreak');
    setBreaks({ check: false });
    expect(hoursCheck([r], '2026-12-10').findings.map((f) => f.kind)).not.toContain('twoBreaks');
  });
});
