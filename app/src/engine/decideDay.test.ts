import { describe, expect, it } from 'vitest';
import { decideDay } from './decideDay';
import { payByWeek } from './pay';
import { defaultSettings, type Settings } from './settings';
import { at, payWeekStart } from './time';
import type { LocationEvent, SavedPlace } from './types';

// Made-up points, ~5 km apart. No real addresses.
const HOME = { lat: -27.5, lon: 153.0 };
const SITE_A = { lat: -27.45, lon: 153.0 };
const SITE_B = { lat: -27.4, lon: 153.0 };
const SERVO = { lat: -27.475, lon: 153.0 };
const SHED = { lat: -27.45, lon: 153.05 };
const WHOLESALER = { lat: -27.42, lon: 153.05 };

const places: SavedPlace[] = [
  { id: 'home', name: 'Home', kind: 'home', ...HOME, radius: 150 },
  { id: 'shed', name: 'The Shed', kind: 'shed', ...SHED, radius: 150 },
  { id: 'lh', name: 'L&H', kind: 'wholesaler', ...WHOLESALER, radius: 60 },
];
const settings: Settings = { ...defaultSettings, places };

const D = '2026-12-08'; // a Tuesday
const p = (time: string, pt: { lat: number; lon: number }, date = D): LocationEvent => ({
  t: at(date, time),
  ...pt,
  kind: 'ping',
});
const hm = (t: number | null) =>
  t === null ? null : new Date(t + 10 * 3600000).toISOString().slice(11, 16);
const NIGHT = at(D, '21:42');

describe('clock-on (rule 1)', () => {
  it('starts at first arrival of a 30+ minute stay between 5am and 12pm', () => {
    const ev = [p('05:50', HOME), p('06:20', SITE_A), p('15:00', SERVO), p('15:20', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(hm(d.start.final)).toBe('06:20');
  });

  it('ignores a stay that starts before 5am', () => {
    const ev = [p('04:00', SITE_A), p('04:50', HOME), p('06:30', SITE_B), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(hm(d.start.final)).toBe('06:30');
  });

  it('joins short visits to the same site when the gap is 20 minutes or less', () => {
    // 06:00–06:15 at site, quick drive (one ping), back 06:30, stays till afternoon
    const ev = [p('06:00', SITE_A), p('06:15', SERVO), p('06:30', SITE_A), p('15:10', SERVO), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(hm(d.start.final)).toBe('06:00');
  });

  it('a wholesaler stop can clock on, at any length, on a weekday', () => {
    const ev = [p('06:00', WHOLESALER), p('06:10', SITE_A), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(hm(d.start.final)).toBe('06:00');
    expect(d.route.find((r) => r.role === 'wholesaler')?.jobNumber).toBeUndefined();
  });

  it('a wholesaler stop cannot clock on at the weekend', () => {
    const sat = '2026-12-12';
    const ev = [p('06:00', WHOLESALER, sat), p('06:10', HOME, sat)];
    const d = decideDay(sat, ev, settings, { now: at(sat, '21:42') });
    expect(d.status).toBe('noWork');
  });
});

describe('clock-off (rules 2 and 3)', () => {
  it('home after 3pm clocks off at leaving the last site, not at home arrival', () => {
    const ev = [p('06:00', SITE_A), p('15:20', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.status).toBe('closed');
    // 5.5 km at 40 km/h ≈ 8 min of driving, so he left about 15:12
    expect(hm(d.finish.final)).toBe('15:11');
  });

  it('a servo stop on the way home never sets the finish', () => {
    const ev = [p('06:00', SITE_A), p('15:00', SERVO), p('15:10', SERVO), p('15:25', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.route.some((r) => r.role === 'transit')).toBe(true);
    expect(hm(d.finish.final)).toBe('14:55');
  });

  it('home before 3pm asks once and does not clock off', () => {
    const ev = [p('06:00', SITE_A), p('13:00', HOME)];
    const d = decideDay(D, ev, settings, { now: at(D, '13:30') });
    expect(d.status).toBe('askEarlyFinish');
    expect(d.finish.final).toBeNull();
  });

  it('after an early home visit, going back to work and home after 3pm closes at the last site', () => {
    const ev = [p('06:00', SITE_A), p('12:00', HOME), p('12:45', SITE_B), p('16:00', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.status).toBe('closed');
    expect(hm(d.finish.final)).toBe('15:43');
  });

  it('the Shed counts as work at any length and can set the finish (rule 7)', () => {
    const ev = [p('06:00', SITE_A), p('15:00', SHED), p('15:10', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.route.find((r) => r.role === 'shed')?.isWork).toBe(true);
    expect(hm(d.finish.final)).toBe('15:00');
  });

  it('flags a long silent gap before leaving as needs verifying', () => {
    const ev = [p('06:00', SITE_A), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.needsVerifying).toBe(true);
  });

  it('a geofence exit gives an exact finish that is not flagged', () => {
    const shedOnly: Settings = { ...settings };
    const ev: LocationEvent[] = [
      { t: at(D, '06:00'), ...SHED, kind: 'enter', placeId: 'shed' },
      { t: at(D, '15:04'), ...SHED, kind: 'exit', placeId: 'shed' },
      p('15:20', HOME),
    ];
    const d = decideDay(D, ev, shedOnly, { now: NIGHT });
    expect(hm(d.finish.final)).toBe('15:04');
    expect(d.needsVerifying).toBe(false);
  });
});

describe('closed days and edits (rules 4, feature 1/2)', () => {
  it('a closed day never reopens, even if new events arrive', () => {
    const ev = [p('06:00', SITE_A), p('15:20', HOME)];
    const closed = decideDay(D, ev, settings, { now: NIGHT });
    const later = decideDay(D, [...ev, p('17:00', SITE_B), p('19:00', HOME)], settings, {
      now: NIGHT,
      previous: closed,
    });
    expect(later.finish.final).toBe(closed.finish.final);
  });

  it('his edit wins and keeps the auto value next to it', () => {
    const ev = [p('06:00', SITE_A), p('15:20', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT, overrides: { finish: at(D, '14:30') } });
    expect(d.finish.source).toBe('codie');
    expect(hm(d.finish.final)).toBe('14:30');
    expect(hm(d.finish.auto)).toBe('15:11');
  });
});

describe('lunch and overtime (rules 5 and 10)', () => {
  it('takes 30 minutes lunch off a 5+ hour day before the 7.6 h split', () => {
    const ev = [p('06:00', SITE_A), p('16:00', HOME)]; // leaves ~15:52 → 592 min worked
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(d.lunchMinutes.final).toBe(30);
    expect(d.paidMinutes).toBe(d.workedMinutes - 30);
    expect(d.ordinaryMinutes).toBe(456);
    expect(d.overtimeMinutes).toBe(d.paidMinutes - 456);
  });

  it('no lunch on a short day', () => {
    const ev = [p('06:00', SITE_A), p('09:00', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT, overrides: { finish: at(D, '10:00') } });
    expect(d.lunchMinutes.final).toBe(0);
  });

  it('his lunch edit always wins', () => {
    const ev = [p('06:00', SITE_A), p('16:00', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT, overrides: { lunchMinutes: 0 } });
    expect(d.lunchMinutes).toMatchObject({ auto: 30, final: 0, source: 'codie' });
  });

  it('pay weeks run Thursday to Wednesday', () => {
    expect(payWeekStart('2026-12-08', 4)).toBe('2026-12-03'); // Tue → previous Thu
    expect(payWeekStart('2026-12-10', 4)).toBe('2026-12-10'); // Thu starts a week
  });

  it('pay estimate uses ordinary and overtime rates', () => {
    const ev = [p('06:00', SITE_A), p('16:00', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    const [w] = payByWeek([d], settings);
    const expected = (d.ordinaryMinutes / 60) * 17.97 + (d.overtimeMinutes / 60) * 26.955;
    expect(w.estimate).toBeCloseTo(expected, 2);
  });
});

describe('jobs, transit and day off (rules 6, 9, 11)', () => {
  it('numbers jobs in time order and skips a hand-set number', () => {
    const ev = [p('06:00', SITE_A), p('10:00', SITE_B), p('15:30', HOME)];
    const auto = decideDay(D, ev, settings, { now: NIGHT });
    expect(auto.route.filter((r) => r.role === 'job').map((r) => r.label)).toEqual(['1st job', '2nd job']);

    const hand = decideDay(D, ev, settings, {
      now: NIGHT,
      overrides: { jobNumbers: { [at(D, '10:00')]: 1 } },
    });
    expect(hand.route.filter((r) => r.role === 'job').map((r) => r.jobNumber)).toEqual([2, 1]);
  });

  it('bunches small stops into one Transit row', () => {
    const ev = [p('06:00', SITE_A), p('10:00', SERVO), p('10:05', { lat: -27.43, lon: 153.0 }), p('10:15', SITE_B), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    const transit = d.route.filter((r) => r.role === 'transit');
    expect(transit).toHaveLength(1);
    expect(transit[0].stops).toBe(2);
  });

  it('a full day off records nothing', () => {
    const ev = [p('06:00', SITE_A), p('15:30', HOME)];
    const d = decideDay(D, ev, settings, { now: NIGHT, dayOff: { note: 'Sick' } });
    expect(d.status).toBe('dayOff');
    expect(d.paidMinutes).toBe(0);
  });

  it('a half day keeps the morning', () => {
    const ev = [p('06:00', SITE_A)];
    const d = decideDay(D, ev, settings, { now: NIGHT, dayOff: { note: 'Sick', halfDayAt: at(D, '11:00') } });
    expect(d.status).toBe('closed');
    expect(hm(d.finish.final)).toBe('11:00');
  });
});

describe('iOS visits', () => {
  it('a visit leave event gives an exact, unflagged finish at an unsaved site', () => {
    const ev: LocationEvent[] = [
      { t: at(D, '06:05'), ...SITE_A, kind: 'arrive' },
      { t: at(D, '15:07'), ...SITE_A, kind: 'leave' },
      p('15:25', HOME),
    ];
    const d = decideDay(D, ev, settings, { now: NIGHT });
    expect(hm(d.start.final)).toBe('06:05');
    expect(hm(d.finish.final)).toBe('15:07');
    expect(d.needsVerifying).toBe(false);
  });
});

describe('day-closer', () => {
  it('closes a day still open at 21:42 at the last site, flagged', () => {
    const ev = [p('06:00', SITE_A), p('14:00', SITE_B), p('17:00', SERVO)];
    const d = decideDay(D, ev, settings, { now: at(D, '21:43'), closeAt: at(D, '21:42') });
    expect(d.status).toBe('closed');
    expect(d.needsVerifying).toBe(true);
    expect(d.finish.final).not.toBeNull();
  });

  it('leaves the day open before 21:42', () => {
    const ev = [p('06:00', SITE_A), p('14:00', SITE_B)];
    const d = decideDay(D, ev, settings, { now: at(D, '18:00'), closeAt: at(D, '21:42') });
    expect(d.status).toBe('open');
  });
});
