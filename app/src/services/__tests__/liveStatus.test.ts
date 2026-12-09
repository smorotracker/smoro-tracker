import { computeDay } from '../../engine/day';
import { demoPings, demoPlaces } from '../../engine/demo';
import { addDays } from '../../engine/time';

const demoDay = (day: string, now: number) =>
  computeDay({ day, pings: [...demoPings(addDays(day, -1), now).slice(-1), ...demoPings(day, now)], places: demoPlaces, now });
import { liveProps } from '../liveStatus';

describe('Live Activity content', () => {
  it('shows nothing before work starts', () => {
    const r = computeDay({ day: '2026-12-09', pings: [], places: [], now: Date.parse('2026-12-08T19:00:00Z') });
    expect(liveProps(r)).toBeNull();
  });

  it('shows start time and site while on shift, then the finish once the day ends', () => {
    const open = demoDay('2026-12-09', Date.parse('2026-12-09T02:30:00Z'));
    const p = liveProps(open)!;
    expect(p.since).toMatch(/^\d{1,2}:\d\d [ap]m$/);
    expect(p.site).toMatch(/^On at |At work/);
    expect(p.finished).toBeUndefined();

    const done = demoDay('2026-12-08', Date.parse('2026-12-09T02:30:00Z'));
    expect(liveProps(done)!.finished).toMatch(/^Off at \d{1,2}:\d\d [ap]m · \d+h \d+m$/);
  });
});
