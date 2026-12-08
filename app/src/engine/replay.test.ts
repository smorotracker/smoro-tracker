/// <reference types="node" />
/**
 * Replay harness and rule 12 gate: runs saved days through the engine and checks
 * the result against what the live tracker (or codie) says the day was.
 *
 * Add a day: drop a JSON file in fixtures/days/ (see fixtures/README.md).
 * Print one file:  REPLAY_FILE=path/to/day.json npm run replay
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decideDay } from './decideDay';
import { fromOwnTracks } from './import';
import { defaultSettings } from './settings';
import { at, BRISBANE_OFFSET_MS } from './time';
import type { LocationEvent, SavedPlace } from './types';

interface Fixture {
  name: string;
  date: string;
  /** Smoro events, or raw OwnTracks messages (set format: "owntracks"). */
  events: unknown[];
  format?: 'smoro' | 'owntracks';
  places?: SavedPlace[];
  expect?: {
    status?: string;
    start?: string | null;
    finish?: string | null;
    paidMinutes?: number;
    needsVerifying?: boolean;
  };
}

const hm = (t: number | null) => (t === null ? null : new Date(t + BRISBANE_OFFSET_MS).toISOString().slice(11, 16));

function run(f: Fixture) {
  const events = f.format === 'owntracks' ? fromOwnTracks(f.events) : (f.events as LocationEvent[]);
  const settings = { ...defaultSettings, places: f.places ?? [] };
  return decideDay(f.date, events, settings, { now: at(f.date, '23:59'), closeAt: at(f.date, '21:42') });
}

const dir = resolve(__dirname, '../../fixtures/days');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('replay gate (rule 12)', () => {
  for (const file of files) {
    const f = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Fixture;
    it(`${file}: ${f.name}`, () => {
      const d = run(f);
      const e = f.expect ?? {};
      if (e.status !== undefined) expect(d.status).toBe(e.status);
      if (e.start !== undefined) expect(hm(d.start.final)).toBe(e.start);
      if (e.finish !== undefined) expect(hm(d.finish.final)).toBe(e.finish);
      if (e.paidMinutes !== undefined) expect(d.paidMinutes).toBe(e.paidMinutes);
      if (e.needsVerifying !== undefined) expect(d.needsVerifying).toBe(e.needsVerifying);
    });
  }
});

const single = process.env.REPLAY_FILE;
if (single) {
  it(`prints ${single}`, () => {
    const f = JSON.parse(readFileSync(resolve(single), 'utf8')) as Fixture;
    const d = run(f);
    const lines = [
      `${f.name} (${f.date}) -> ${d.status}`,
      `Start ${hm(d.start.final)}  Finish ${hm(d.finish.final)}  Lunch ${d.lunchMinutes.final}m`,
      `Paid ${(d.paidMinutes / 60).toFixed(2)} h  (OT ${(d.overtimeMinutes / 60).toFixed(2)} h)${d.needsVerifying ? '  NEEDS VERIFYING' : ''}`,
      ...d.route.map((r) => `  ${hm(r.arrive)}-${hm(r.depart) ?? 'now '}  ${r.label}${r.isWork ? '  (work)' : ''}`),
    ];
    process.stdout.write(`\n${lines.join('\n')}\n\n`);
  });
}
