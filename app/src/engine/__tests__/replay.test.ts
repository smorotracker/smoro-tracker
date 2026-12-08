/// <reference types="node" />
/**
 * Past-day checker and rule 12 gate: replays every day in fixtures/days/ through the
 * engine and fails if a day's hours differ from what codie confirmed.
 * Print one day:  REPLAY_FILE=fixtures/days/owntracks-sample.json npm run replay
 */
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { computeDay } from '../day';
import { fromOwnTracks } from '../import';
import { at, fmtTime } from '../time';
import type { Ping, Place } from '../types';

type Fixture = {
  name: string;
  day: string;
  format?: 'smoro' | 'owntracks';
  pings: unknown[];
  places?: Place[];
  expect?: { status?: string; start?: string | null; finish?: string | null; paidMins?: number; finishEstimated?: boolean };
};

const t = (v: number | null | undefined) => (v === null || v === undefined ? null : fmtTime(v));

function run(f: Fixture) {
  const pings = f.format === 'owntracks' ? fromOwnTracks(f.pings) : (f.pings as Ping[]);
  return computeDay({ day: f.day, pings, places: f.places ?? [], now: at(f.day, 23, 59) });
}

const dir = resolve(__dirname, '../../../fixtures/days');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('replay gate (rule 12)', () => {
  for (const file of files) {
    const f = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Fixture;
    test(`${file}: ${f.name}`, () => {
      const r = run(f);
      const e = f.expect ?? {};
      if (e.status !== undefined) expect(r.status).toBe(e.status);
      if (e.start !== undefined) expect(t(r.shift?.start.final)).toBe(e.start);
      if (e.finish !== undefined) expect(t(r.shift?.finish.final)).toBe(e.finish);
      if (e.paidMins !== undefined) expect(r.paidMins).toBe(e.paidMins);
      if (e.finishEstimated !== undefined) expect(r.shift?.finishEstimated).toBe(e.finishEstimated);
    });
  }
});

const single = process.env.REPLAY_FILE;
if (single) {
  test(`print ${single}`, () => {
    const f = JSON.parse(readFileSync(resolve(single), 'utf8')) as Fixture;
    const r = run(f);
    const lines = [
      `${f.name} (${f.day}) -> ${r.status}`,
      `Start ${t(r.shift?.start.final)}  Finish ${t(r.shift?.finish.final)}${r.shift?.finishEstimated ? ' (estimate)' : ''}  Lunch ${r.shift?.lunchMins.final ?? 0}m`,
      `Paid ${(r.paidMins / 60).toFixed(2)} h  OT ${(r.overtimeMins / 60).toFixed(2)} h  Pay est $${r.pay.toFixed(2)}`,
      ...r.rows.map((x) => `  ${t(x.arrive) ?? ''} - ${t(x.leave) ?? 'now'}  ${x.label}`),
    ];
    process.stdout.write(`\n${lines.join('\n')}\n\n`);
  });
}
