// Siri, the Shortcuts app and the Action Button: "Clock on" / "Clock off" (codie, 10 Dec 2026).
// The App Intent saves the action and the exact time it was asked. This applies the queue
// with the same rules as the Clock on / Clock off buttons, at the time Siri heard it.
import { drainClockQueue, onClockQueued, QueuedClock } from '../../modules/smoro-intents';
import { dayKey } from '../engine/time';
import type { Overrides } from '../engine/types';
import { breakEndOverrides, breakStartOverrides, clockOffOverrides, clockOnOverrides, setLongShiftReminder } from './clock';
import { breaks } from '../engine/breaks';
import { loadDay } from './days';
import { getSettings, makeStore } from './store';

/** What one queued action does to that day's edits, or null to skip it. Pure, for tests.
 *  - Clock on twice: the first one stands.
 *  - Clock off with nothing to finish (no shift, not clocked on): skipped. */
export function planClock(o: Overrides, q: QueuedClock, hasShift: boolean, autoFinish: number | null, now: number): Overrides | null {
  if (q.action === 'breakStart') return breaks().quick && (hasShift || o.open) ? breakStartOverrides(o, q.at) : null;
  if (q.action === 'breakEnd') return breaks().quick ? breakEndOverrides(o, q.at) : null;
  if (q.action === 'on') return o.open ? null : clockOnOverrides(o, q.at);
  if (!o.open && !hasShift) return null;
  if (o.start && o.start.value > q.at) return null; // off before the hand start: a mistake
  return clockOffOverrides(o, q.at, autoFinish, now);
}

let busy: Promise<number> | null = null;

/** Apply everything Siri or a shortcut queued. Returns how many actions were saved. */
export function applyClockQueue(now = Date.now()): Promise<number> {
  // One run at a time: the app opening and a location wake can both call this.
  busy = (busy ?? Promise.resolve(0)).then(() => run(now)).catch(() => 0);
  return busy;
}

async function run(now: number): Promise<number> {
  const items = drainClockQueue().sort((a, b) => a.at - b.at);
  if (!items.length) return 0;
  const settings = await getSettings();
  if (settings.demo) return 0; // demo data never changes from Siri
  const store = makeStore(false);
  let saved = 0;
  for (const q of items) {
    const day = dayKey(q.at);
    const o = await store.getOverrides(day);
    let hasShift = !!o.open;
    let autoFinish: number | null = null;
    if (q.action !== 'on') {
      const r = await loadDay(settings, day, now);
      hasShift = !!r.shift;
      autoFinish = r.shift?.finish.auto ?? null;
    }
    const next = planClock(o, q, hasShift, autoFinish, now);
    if (!next) continue;
    await store.saveOverrides(day, next);
    if (q.action === 'on' || q.action === 'off') await setLongShiftReminder(q.action === 'on' ? q.at : null);
    saved++;
  }
  return saved;
}

export { onClockQueued };
