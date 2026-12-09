import { computeDay, DayInput, freeze, pay } from '../day';
import { demoPings, demoPlaces } from '../demo';
import { LatLon } from '../geo';
import { holidayName } from '../holidays';
import { addDays, at, fmtTime, MIN, payWeekStart } from '../time';
import { Ping, Place } from '../types';

// ---- helpers -------------------------------------------------------------

const TUE = '2026-12-08';
const SAT = '2026-12-05';

const p = (dLatKm: number, dLonKm: number): LatLon => ({ lat: -27.5 + dLatKm / 111, lon: 153 + dLonKm / 98.5 });
const HOME = p(0, 0);
const SHED = p(3, 3);
const LH = p(6, 1);
const JOB_A = p(10, 8);
const JOB_B = p(2, 12);
const SERVO = p(1, 2);

const places: Place[] = [
  { id: 'home', name: 'Home', kind: 'home', radius: 100, ...HOME },
  { id: 'shed', name: 'Shed', kind: 'shed', radius: 100, ...SHED },
  { id: 'lh', name: 'L&H', kind: 'wholesaler', radius: 60, ...LH },
];

const hm = (day: string, s: string) => {
  const [h, m] = s.split(':').map(Number);
  return at(day, h, m);
};

type StaySpec = [where: LatLon, from: string, to: string, opts?: { exit?: boolean; every?: number }];

/** Pings for a list of stays, with a ping every minute while driving between them. */
function timeline(day: string, stays: StaySpec[]): Ping[] {
  const out: Ping[] = [];
  stays.forEach(([where, from, to, opts], i) => {
    const t0 = hm(day, from);
    const t1 = hm(day, to);
    const every = (opts?.every ?? 10) * MIN;
    for (let t = t0; t < t1; t += every) out.push({ t, ...where });
    if (opts?.exit) out.push({ t: t1, ...where, kind: 'exit', region: 'here' });
    const next = stays[i + 1];
    if (next) {
      const n0 = hm(day, next[1]);
      const steps = Math.max(1, Math.round((n0 - t1) / MIN) - 1);
      for (let k = 1; k <= steps; k++) {
        const f = k / (steps + 1);
        out.push({ t: t1 + k * MIN, lat: where.lat + (next[0].lat - where.lat) * f, lon: where.lon + (next[0].lon - where.lon) * f });
      }
    }
  });
  return out;
}

const run = (day: string, stays: StaySpec[], nowHM: string, extra: Partial<DayInput> = {}) =>
  computeDay({ day, pings: timeline(day, stays), places, now: hm(day, nowHM), ...extra });

const near = (a: number | null | undefined, b: number, slackMins = 2) => {
  expect(a).not.toBeNull();
  expect(Math.abs((a as number) - b)).toBeLessThanOrEqual(slackMins * MIN);
};

const normalDay: StaySpec[] = [
  [HOME, '00:05', '05:50'],
  [SHED, '06:10', '06:30'],
  [JOB_A, '06:50', '11:00'],
  [JOB_B, '11:20', '14:40'],
  [HOME, '15:10', '23:50'],
];

// ---- rules ---------------------------------------------------------------

describe('a normal day', () => {
  const r = run(TUE, normalDay, '16:00');

  it('clocks on at the first work stop (the Shed)', () => {
    near(r.shift?.start.final, hm(TUE, '06:10'), 0);
  });

  it('finishes when leaving the last site, not on getting home (rule 2)', () => {
    near(r.shift?.finish.final, hm(TUE, '14:40'));
  });

  it('labels stops: places keep names, jobs numbered, transit between', () => {
    expect(r.rows.map((x) => x.label)).toEqual([
      'Home', 'Transit', 'Shed', 'Transit', '1st job', 'Transit', '2nd job', 'Transit', 'Home',
    ]);
  });

  it('takes 30 min lunch and splits overtime over 7.6 h', () => {
    expect(r.shift?.lunchMins.final).toBe(30);
    expect(r.paidMins).toBeGreaterThanOrEqual(478);
    expect(r.paidMins).toBeLessThanOrEqual(482);
    expect(r.ordinaryMins).toBe(456);
  });

  it('closes straight away when home at/after 3pm (rule 3)', () => {
    expect(r.closeable).toBe(true);
    expect(r.askEarlyHome).toBe(false);
    expect(r.status).toBe('finished');
  });
});

describe('home before 3pm (rule 3)', () => {
  const stays: StaySpec[] = [
    [HOME, '00:05', '05:50'],
    [JOB_A, '06:20', '13:30'],
    [HOME, '14:00', '23:50'],
  ];
  it('asks once and does not clock off', () => {
    const r = run(TUE, stays, '14:30');
    expect(r.askEarlyHome).toBe(true);
    expect(r.closeable).toBe(false);
  });
  it('closes at the last site when he says yes', () => {
    const r = run(TUE, stays, '14:30', { earlyAnswer: 'yes' });
    expect(r.closeable).toBe(true);
    near(r.shift?.finish.final, hm(TUE, '13:30'));
  });
  it('stays open when he says no, until the day closer', () => {
    expect(run(TUE, stays, '14:30', { earlyAnswer: 'no' }).closeable).toBe(false);
    expect(run(TUE, stays, '21:42', { earlyAnswer: 'no' }).closeable).toBe(true);
  });
});

it('a quick servo stop on the way home never sets the finish', () => {
  const r = run(
    TUE,
    [
      [HOME, '00:05', '05:50'],
      [JOB_A, '06:20', '14:00'],
      [SERVO, '14:30', '14:40'],
      [HOME, '15:10', '23:50'],
    ],
    '16:00',
  );
  near(r.shift?.finish.final, hm(TUE, '14:00'));
  expect(r.rows.map((x) => x.label)).toEqual(['Home', 'Transit', '1st job', 'Transit', 'Home']);
});

describe('clock-on window (rule 1)', () => {
  it('no clock-on for a first job after 12pm', () => {
    const r = run(TUE, [[HOME, '00:05', '12:10'], [JOB_A, '12:30', '15:00'], [HOME, '15:30', '23:50']], '16:00');
    expect(r.shift).toBeNull();
    expect(r.status).toBe('none');
  });
  it('a stay before 5am does not clock on; the next one does', () => {
    const r = run(TUE, [[HOME, '00:05', '04:00'], [JOB_A, '04:20', '05:30'], [JOB_B, '05:50', '14:00'], [HOME, '14:30', '23:50']], '16:00');
    near(r.shift?.start.final, hm(TUE, '05:50'), 0);
  });
  it('short visits to the same site join (gap ≤ 20 min) and backdate', () => {
    const r = run(
      TUE,
      [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '06:40'], [SERVO, '06:45', '06:50'], [JOB_A, '06:55', '14:00'], [HOME, '14:30', '23:50']],
      '16:00',
    );
    near(r.shift?.start.final, hm(TUE, '06:20'), 0);
    expect(r.rows.filter((x) => x.kind === 'job')).toHaveLength(1);
  });
});

describe('job labels (rule 6)', () => {
  it('a stop under 30 min is not a job', () => {
    const r = run(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '13:00'], [JOB_B, '13:20', '13:40'], [HOME, '14:10', '23:50']], '20:00');
    expect(r.rows.filter((x) => x.kind === 'job')).toHaveLength(1);
  });
  it('going back to an earlier site keeps its number', () => {
    const r = run(
      TUE,
      [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '09:00'], [JOB_B, '09:30', '11:00'], [JOB_A, '11:30', '14:00'], [HOME, '14:30', '23:50']],
      '20:00',
    );
    expect(r.rows.filter((x) => x.kind === 'job').map((x) => x.label)).toEqual(['1st job', '2nd job', '1st job']);
  });
  it('a hand-set number is reserved: auto numbering skips it', () => {
    const first = run(TUE, normalDay, '16:00');
    const jobA = first.rows.find((x) => x.kind === 'job')!;
    const r = run(TUE, normalDay, '16:00', {
      overrides: { jobLabels: { [jobA.id]: { value: 1, autoAtEdit: 1, at: 0 } } },
    });
    const jobs = r.rows.filter((x) => x.kind === 'job');
    expect(jobs[0].label).toBe('1st job');
    expect(jobs[0].labelEdited).toBe(true);
    expect(jobs[1].label).toBe('2nd job');

    const r2 = run(TUE, normalDay, '16:00', {
      overrides: { jobLabels: { [jobA.id]: { value: 2, autoAtEdit: 1, at: 0 } } },
    });
    const jobs2 = r2.rows.filter((x) => x.kind === 'job');
    expect(jobs2.map((x) => x.jobNumber)).toEqual([2, 1]);
  });
});

describe('Shed and wholesalers (rules 7, 8)', () => {
  it('a short Shed visit can clock on (confirmed by Codie, 8 Dec 2026)', () => {
    const r = run(TUE, [[HOME, '00:05', '05:50'], [SHED, '06:05', '06:12'], [JOB_A, '06:35', '14:00'], [HOME, '14:30', '23:50']], '16:00');
    near(r.shift?.start.final, hm(TUE, '06:05'), 0);
  });
  it('a short Shed visit counts and can set the finish', () => {
    const r = run(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '14:00'], [SHED, '14:20', '14:30'], [HOME, '15:10', '23:50']], '16:00');
    near(r.shift?.finish.final, hm(TUE, '14:30'));
  });
  it('a wholesaler stop counts at any length and never takes a job number', () => {
    const r = run(TUE, [[HOME, '00:05', '06:00'], [LH, '06:15', '06:25'], [JOB_A, '06:45', '14:00'], [HOME, '14:30', '23:50']], '16:00');
    near(r.shift?.start.final, hm(TUE, '06:15'), 0);
    expect(r.rows.map((x) => x.label)).toEqual(['Home', 'Transit', 'L&H', 'Transit', '1st job', 'Transit', 'Home']);
  });
  it('a wholesaler cannot clock on at the weekend', () => {
    const r = run(SAT, [[HOME, '00:05', '07:00'], [LH, '07:15', '07:35'], [HOME, '08:00', '23:50']], '12:00');
    expect(r.shift).toBeNull();
  });
});

describe('lunch (rule 5)', () => {
  it('no lunch under 5 hours', () => {
    const r = run(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '10:30'], [HOME, '11:00', '23:50']], '20:00');
    expect(r.shift?.lunchMins.final).toBe(0);
  });
  it('his lunch edit always wins', () => {
    const r = run(TUE, normalDay, '16:00', { overrides: { lunchMins: { value: 45, autoAtEdit: 30, at: 1 } } });
    expect(r.shift?.lunchMins).toMatchObject({ auto: 30, final: 45, source: 'codie' });
  });
});

describe('edits: auto vs final', () => {
  it('recalculation never changes a field Codie set, and logs what it would have done', () => {
    const edited = hm(TUE, '06:00');
    const r = run(TUE, normalDay, '16:00', {
      overrides: { start: { value: edited, autoAtEdit: hm(TUE, '06:30'), at: 1 } },
    });
    expect(r.shift?.start.final).toBe(edited);
    expect(r.shift?.start.source).toBe('codie');
    expect(r.skipped[0]).toMatch(/^Start: auto would now be 6:10 am/);
  });
  it('without the override, the field goes back to auto (undo)', () => {
    const r = run(TUE, normalDay, '16:00');
    expect(r.shift?.start.source).toBe('auto');
  });
});

describe('closed days never reopen (rule 4)', () => {
  it('a frozen day ignores new pings', () => {
    const input: DayInput = { day: TUE, pings: timeline(TUE, normalDay), places, now: hm(TUE, '16:00') };
    const frozen = freeze(input);
    const later = timeline(TUE, [[JOB_B, '16:30', '18:00']]);
    const r = computeDay({ ...input, pings: [...input.pings, ...later], frozen, now: hm(TUE, '22:00') });
    expect(r.status).toBe('closed');
    expect(r.shift?.finish.final).toBe(frozen.finishAuto);
  });
});

describe('day off (rule 9)', () => {
  it('a full day off has no shift', () => {
    const r = run(TUE, normalDay, '16:00', { dayOff: { note: 'Sick', half: false, at: 0 } });
    expect(r.status).toBe('dayoff');
    expect(r.shift).toBeNull();
  });
  it('a half day keeps the morning', () => {
    const r = run(TUE, normalDay, '16:00', { dayOff: { note: 'Sick', half: true, at: hm(TUE, '10:00') } });
    near(r.shift?.finish.final, hm(TUE, '10:00'), 0);
    expect(r.closeable).toBe(true);
  });
});

describe('leaving-time rule', () => {
  it('a fence exit gives the exact time', () => {
    const r = run(
      TUE,
      [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '14:13', { exit: true, every: 60 }], [HOME, '14:40', '23:50']],
      '16:00',
    );
    expect(r.shift?.finish.final).toBe(hm(TUE, '14:13'));
    expect(r.shift?.finishEstimated).toBe(false);
  });
  it('a false fence exit (still in the same spot after) is ignored', () => {
    const pings = timeline(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '14:00'], [HOME, '14:40', '23:50']]);
    pings.push({ t: hm(TUE, '09:00'), ...JOB_A, kind: 'exit', region: 'here' });
    const r = computeDay({ day: TUE, pings, places, now: hm(TUE, '16:00') });
    expect(r.rows.filter((x) => x.kind === 'job')).toHaveLength(1);
    near(r.shift?.finish.final, hm(TUE, '14:00'));
  });
  it('a long gap with no pings is flagged "needs verifying"', () => {
    const pings = timeline(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '14:00', { every: 60 }], [HOME, '14:40', '23:50']]);
    const r = computeDay({ day: TUE, pings, places, now: hm(TUE, '16:00') });
    expect(r.shift?.finishEstimated).toBe(true);
  });
  it('still on site at the day closer: finish = last ping there, flagged', () => {
    const r = run(TUE, [[HOME, '00:05', '06:00'], [JOB_A, '06:20', '21:50']], '21:42');
    expect(r.closeable).toBe(true);
    expect(r.shift?.finishEstimated).toBe(true);
  });
});

// ---- pay, weeks, holidays --------------------------------------------------

it('pay: ordinary to 7.6 h, overtime after (rule 10)', () => {
  const r = pay(8 * 60);
  expect(r.pay).toBeCloseTo(7.6 * 17.97 + 0.4 * 26.955, 6);
});

it('pay weeks run Thursday to Wednesday', () => {
  expect(payWeekStart('2026-12-08')).toBe('2026-12-03');
  expect(payWeekStart('2026-12-03')).toBe('2026-12-03');
  expect(payWeekStart('2026-12-09')).toBe('2026-12-03');
  expect(payWeekStart('2026-12-10')).toBe('2026-12-10');
});

it('times show in Brisbane time', () => {
  expect(fmtTime(at(TUE, 6, 5))).toBe('6:05 am');
  expect(fmtTime(at(TUE, 12, 0))).toBe('12:00 pm');
  expect(fmtTime(at(TUE, 0, 0))).toBe('12:00 am');
});

it('QLD public holidays', () => {
  expect(holidayName('2026-04-03')).toBe('Good Friday');
  expect(holidayName('2026-04-06')).toBe('Easter Monday');
  expect(holidayName('2026-05-04')).toBe('Labour Day');
  expect(holidayName('2026-10-05')).toBe("King's Birthday");
  expect(holidayName('2026-12-28')).toBe('Boxing Day (extra)'); // Boxing Day is a Saturday
  expect(holidayName('2027-12-27')).toBe('Christmas (extra)');
  expect(holidayName('2027-12-28')).toBe('Boxing Day (extra)');
  expect(holidayName('2026-12-08')).toBeUndefined();
});

it('matches every date on the Muse tracker holiday list (2026 + 2027)', () => {
  const muse = [
    '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-04', '2026-04-05', '2026-04-06', '2026-04-25',
    '2026-05-04', '2026-08-12', '2026-10-05', '2026-12-25', '2026-12-26', '2026-12-28',
    '2027-01-01', '2027-01-26', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-25',
    '2027-04-26', '2027-05-03', '2027-08-11', '2027-10-04', '2027-12-25', '2027-12-26', '2027-12-27', '2027-12-28',
  ];
  for (const d of muse) expect([d, holidayName(d)]).toEqual([d, expect.any(String)]);
  expect(holidayName('2026-08-12')).toBe('Ekka');
  expect(holidayName('2027-04-26')).toBe('Anzac Day (extra)');
  expect(holidayName('2026-04-27')).toBeUndefined(); // Anzac on a Saturday: no extra day
});

// ---- "Start earlier?" and the home-gap check (from the Muse tracker) --------

describe('start earlier?', () => {
  const COFFEE = p(1.5, 5);
  const SUPPLIER = p(4, 6);
  const day: StaySpec[] = [
    [HOME, '00:05', '05:40'],
    [SUPPLIER, '05:55', '06:15'], // 20 min, unnamed: offered
    [JOB_A, '06:40', '11:00'],
    [JOB_B, '11:20', '14:40'],
    [HOME, '15:10', '23:50'],
  ];
  const r = run(TUE, day, '16:00');

  it('offers a short unnamed stop before clock-on', () => {
    near(r.shift?.start.final, hm(TUE, '06:40'), 0);
    expect(r.earlyStarts).toHaveLength(1);
    near(r.earlyStarts[0].arrive, hm(TUE, '05:55'), 0);
  });

  it('never moves the start by itself', () => {
    expect(r.shift?.start.source).toBe('auto');
  });

  it('"Start here" uses it, and then stops offering it', () => {
    const e = r.earlyStarts[0];
    const r2 = run(TUE, day, '16:00', {
      overrides: { start: { value: e.arrive, autoAtEdit: r.shift!.start.auto, at: 0 }, startFrom: e.id },
    });
    near(r2.shift?.start.final, hm(TUE, '05:55'), 0);
    expect(r2.earlyStarts).toHaveLength(0);
  });

  it('skips food and fuel stops', () => {
    const e = r.earlyStarts[0];
    expect(run(TUE, day, '16:00', { foodFuel: { [e.key]: true } }).earlyStarts).toHaveLength(0);
  });

  it('skips stops under 5 min, over 29 min, before 5am and saved places', () => {
    const r3 = run(
      TUE,
      [
        [HOME, '00:05', '04:20'],
        [COFFEE, '04:30', '04:50'], // before 5am
        [SUPPLIER, '05:05', '05:45'], // 40 min: a job, not an offer
        [SHED, '06:00', '06:10'], // saved place
        [JOB_A, '06:30', '14:00'],
        [HOME, '14:30', '23:50'],
      ],
      '16:00',
    );
    expect(r3.earlyStarts).toHaveLength(0);
  });

  it('day off offers none', () => {
    const r4 = run(TUE, day, '16:00', { dayOff: { note: 'Sick', half: true, at: hm(TUE, '16:00') } });
    expect(r4.earlyStarts).toHaveLength(0);
  });
});

describe('home-gap check', () => {
  it('home over an hour after leaving site: check the finish', () => {
    const r = run(
      TUE,
      [
        [HOME, '00:05', '06:00'],
        [JOB_A, '06:30', '14:00'],
        [SERVO, '14:20', '14:45'], // 25 min: not a job
        [HOME, '15:30', '23:50'], // 90 min after leaving site
      ],
      '23:55',
    );
    expect(r.shift?.homeLate).toBe(true);
  });

  it('home soon after: no check', () => {
    expect(run(TUE, normalDay, '23:55').shift?.homeLate).toBe(false);
  });
});

// ---- demo data runs through the real engine --------------------------------

describe('demo data', () => {
  it('every weekday for 6 weeks gives a sensible closed-out shift', () => {
    let day = '2026-10-29';
    for (let i = 0; i < 42; i++, day = addDays(day, 1)) {
      const prev = demoPings(addDays(day, -1), Infinity);
      const pings = [...prev.slice(-1), ...demoPings(day, Infinity)];
      const r = computeDay({ day, pings, places: demoPlaces, now: at(day, 23, 59) });
      const wd = new Date(day).getUTCDay();
      if (wd === 0 || wd === 6) {
        expect(r.shift).toBeNull();
        continue;
      }
      expect(r.shift).not.toBeNull();
      expect(r.closeable).toBe(true);
      expect(r.paidMins).toBeGreaterThan(5 * 60);
      expect(r.paidMins).toBeLessThan(12 * 60);
      expect(r.rows[0].label).toBe('Home');
      expect(r.rows[r.rows.length - 1].label).toBe('Home');
      // Drives are minutes, not hours.
      for (const row of r.rows.filter((x) => x.kind === 'transit')) expect(row.minutes).toBeLessThan(90);
      // Pins never clash: only Home uses H, only the Shed uses S.
      for (const row of r.rows) {
        if (row.pin === 'H') expect(row.kind).toBe('home');
        if (row.pin === 'S') expect(row.kind).toBe('shed');
      }
    }
  });
});
