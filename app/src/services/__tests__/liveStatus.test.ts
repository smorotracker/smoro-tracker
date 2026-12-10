import { computeDay } from '../../engine/day';
import { demoPings, demoPlaces } from '../../engine/demo';
import { addDays } from '../../engine/time';

const demoDay = (day: string, now: number) =>
  computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
import { liveProps, nowState, nowWidgetProps } from '../liveStatus';

describe('Live Activity content', () => {
  it('shows nothing before work starts', () => {
    const r = computeDay({ day: '2026-12-09', pings: [], places: [], now: Date.parse('2026-12-08T19:00:00Z') });
    expect(liveProps(r)).toBeNull();
  });

  it('shows start time and site while on shift, then the finish once the day ends', () => {
    const open = demoDay('2026-12-09', Date.parse('2026-12-09T02:30:00Z'));
    const p = liveProps(open)!;
    expect(p.since).toMatch(/^\d{1,2}:\d\d [ap]m$/);
    expect(p.now.length).toBeGreaterThan(0);
    expect(p.finished).toBeUndefined();

    const done = demoDay('2026-12-08', Date.parse('2026-12-09T02:30:00Z'));
    expect(liveProps(done)!.finished).toMatch(/^Off at \d{1,2}:\d\d [ap]m · \d+h \d+m$/);
  });

  // Demo day 9 Dec (Brisbane = UTC+10): Shed ~5:53, drive ~6:15, 1st job from ~7:00.
  const at = (hhmm: string) => Date.parse(`2026-12-09T${hhmm}:00+10:00`);

  it('says "In transit" while driving, timing the drive', () => {
    const r = demoDay('2026-12-09', at('06:30'));
    const n = nowState(r)!;
    expect(n.title).toBe('In transit');
    expect(n.transit).toBe(true);
    expect(n.sinceMs).toBeLessThanOrEqual(at('06:30'));
    expect(liveProps(r)!.now).toBe('In transit');
  });

  it('shows "1st job · address" and times how long you have been there', () => {
    const r = demoDay('2026-12-09', at('08:00'));
    const n = nowState(r)!;
    expect(n.title).toBe('1st job');
    expect(n.job).toBe(true);
    const row = r.rows.filter((x) => x.kind === 'job')[0];
    expect(n.sinceMs).toBe(row.arrive);
    expect(liveProps(r, '12 Smith St, Nerang')!.now).toBe('1st job · 12 Smith St, Nerang');
    const w = nowWidgetProps(r, null, '12 Smith St, Nerang');
    expect(w).toMatchObject({ state: 'on', title: '1st job', place: '12 Smith St, Nerang' });
  });

  it('uses the place name (not an address) at the shed', () => {
    const r = demoDay('2026-12-09', at('06:00'));
    expect(liveProps(r, 'ignored')!.now).toBe('Shed');
  });

  it('widget says "Not started" before work and "Day done" after', () => {
    const before = computeDay({ day: '2026-12-09', pings: [], places: [], now: at('04:00') });
    expect(nowWidgetProps(before, null).title).toBe('Not started');
    const done = demoDay('2026-12-08', at('20:00'));
    expect(nowWidgetProps(done, null)).toMatchObject({ state: 'off', title: 'Day done' });
  });
});
