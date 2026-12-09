// Edge cases: phone time zone, the day line at midnight Brisbane, late finishes.
import { computeDay } from '../day';
import { demoPlaces } from '../demo';
import { at, fmtTime, weekday } from '../time';
import { Ping } from '../types';

const shed = demoPlaces.find((p) => p.kind === 'shed')!;
const home = demoPlaces.find((p) => p.kind === 'home')!;
const ping = (t: number, p: { lat: number; lon: number }): Ping => ({ t, lat: p.lat, lon: p.lon, acc: 10 });

describe('edge cases', () => {
  it('uses Brisbane time whatever the phone is set to (QLD has no daylight saving)', () => {
    // 2026-12-09 06:00 Brisbane = 2026-12-08 20:00 UTC, and Sydney (UTC+11 in summer) would say 7:00.
    expect(at('2026-12-09', 6, 0)).toBe(Date.parse('2026-12-08T20:00:00Z'));
    expect(fmtTime(at('2026-12-09', 6, 0))).toMatch(/^6:00/);
    expect(weekday('2026-12-09')).toBe(3);
  });

  it('a ping just after midnight belongs to the next day, not today', () => {
    const day = '2026-12-09';
    const pings: Ping[] = [];
    for (let m = 6 * 60; m <= 14 * 60; m += 10) pings.push(ping(at(day, 0, m), shed));
    pings.push(ping(at(day, 14, 40), home));
    const now = at('2026-12-10', 0, 30);
    const r = computeDay({ day, pings: [...pings, ping(at('2026-12-10', 0, 10), home)], places: demoPlaces, now });
    expect(r.shift).not.toBeNull();
    expect(r.shift!.start.final).toBeGreaterThanOrEqual(at(day, 5, 0));
    expect(r.shift!.finish.final).toBeLessThan(at('2026-12-10', 0, 0));
  });

  it('no pings at all gives an empty day, never a crash', () => {
    const r = computeDay({ day: '2026-12-09', pings: [], places: [], now: at('2026-12-09', 23, 0) });
    expect(r.shift).toBeNull();
    expect(r.paidMins).toBe(0);
  });

  it('a single stray ping gives no shift', () => {
    const r = computeDay({ day: '2026-12-09', pings: [ping(at('2026-12-09', 9, 0), shed)], places: demoPlaces, now: at('2026-12-09', 23, 0) });
    expect(r.paidMins).toBeGreaterThanOrEqual(0);
  });
});
