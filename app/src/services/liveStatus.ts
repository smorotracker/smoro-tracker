// Keeps the Lock Screen Live Activity and the Home Screen widgets in step with today.
// iPhone only, real tracking only. Everything is best-effort: a failure never touches tracking.
//
// Limits (iOS, not ours):
// - A Live Activity can only START while Smoro is open. Updates and ending work from the background.
//   So it appears the first time you open Smoro during a shift, then keeps itself up to date.
// - iOS removes a Live Activity after 8 hours on screen (12 on the Lock Screen).
// - Home Screen widgets refresh on a daily budget set by iOS. Their timers tick by themselves,
//   but a new state (arriving at the next job) can show a little late.
import { Platform } from 'react-native';
import { fmtTime } from '../engine/time';
import type { DayResult } from '../engine/types';
import type { WeekSummary } from '../engine/week';
import { fmtHours, weekTargetMins } from '../engine/workWeek';
import { clock as themeClock, hm } from '../theme';
import type { NowWidgetProps } from '../widgets/NowWidget';
import type { ShiftActivityProps } from '../widgets/ShiftActivity';
import { addressFor } from './address';

const on = Platform.OS === 'ios';
const clock = (t: number) => themeClock(fmtTime(t));

function mods() {
  // Loaded lazily so web and tests never touch the native module.
  return {
    activity: require('../widgets/ShiftActivity').default,
    week: require('../widgets/WeekWidget').default,
    now: require('../widgets/NowWidget').default,
  };
}

/** What you're doing right now, while a shift is open. Uses the route-list name ("1st job", "Shed"). */
export type NowState = { title: string; sinceMs: number; transit: boolean; job: boolean; lat?: number; lon?: number };

/** Day over? While driving between jobs the engine already has a provisional finish, so go by status. */
const done = (today: DayResult) => today.status === 'finished' || today.status === 'closed';

export function nowState(today: DayResult): NowState | null {
  const sh = today.shift;
  if (!sh || done(today)) return null;
  const stops = today.rows.filter((r) => r.kind !== 'transit');
  const last = stops[stops.length - 1];
  // Clocked on by hand with no GPS: no stops to go on.
  if (!last) return { title: today.clockedOn ? 'Clocked on' : 'At work', sinceMs: sh.start.final, transit: false, job: false };
  if (last.leave !== undefined) return { title: 'In transit', sinceMs: last.leave, transit: true, job: false };
  return { title: last.label, sinceMs: last.arrive ?? sh.start.final, transit: false, job: last.kind === 'job', lat: last.lat, lon: last.lon };
}

/** Live Activity content. `place` = street address for a job, when the phone found one. */
export function liveProps(today: DayResult, place?: string | null): ShiftActivityProps | null {
  const sh = today.shift;
  if (!sh) return null;
  const base = { since: clock(sh.start.final), startMs: sh.start.final };
  if (done(today) && sh.finish.final != null) {
    return { ...base, now: 'Day done', nowSinceMs: sh.finish.final, transit: false, finished: `Off at ${clock(sh.finish.final)} · ${hm(today.paidMins)}` };
  }
  const n = nowState(today)!;
  return { ...base, now: place && n.job ? `${n.title} · ${place}` : n.title, nowSinceMs: n.sinceMs, transit: n.transit };
}

/** Home/Lock Screen "Now" widget content. */
export function nowWidgetProps(today: DayResult, week: WeekSummary | null, place?: string | null): NowWidgetProps {
  const sh = today.shift;
  const weekLine = week ? `This week ${hm(week.paidMins)} of ${fmtHours(weekTargetMins())}` : 'Smoro';
  if (!sh) return { state: 'idle', title: today.status === 'dayoff' ? today.dayOff?.note ?? 'Day off' : 'Not started', place: '', sinceMs: 0, transit: false, line: weekLine };
  if (done(today) && sh.finish.final != null) return { state: 'off', title: 'Day done', place: `Off ${clock(sh.finish.final)} · ${hm(today.paidMins)}`, sinceMs: 0, transit: false, line: weekLine };
  const n = nowState(today)!;
  return { state: 'on', title: n.title, place: (n.job && place) || '', sinceMs: n.sinceMs, transit: n.transit, line: `On since ${clock(sh.start.final)}` };
}

/** Street (or suburb) for the job you're at, if the phone can find it. */
async function placeFor(today: DayResult): Promise<string | null> {
  const n = nowState(today);
  if (!n?.job || n.lat === undefined || n.lon === undefined) return null;
  const a = await addressFor(n.lat, n.lon);
  return a ? [a.street, a.suburb].filter(Boolean).join(', ') || null : null;
}

/** Call after today is worked out. inForeground: true only from the app screen (iOS rule for starting). */
export async function syncLiveStatus(today: DayResult, week: WeekSummary | null, opts: { demo: boolean; inForeground: boolean }) {
  if (!on || opts.demo) return;
  try {
    const m = mods();
    const place = await placeFor(today);
    const props = liveProps(today, place);
    const running = m.activity.getInstances();
    if (!props) {
      await Promise.all(running.map((a: any) => a.end('immediate')));
    } else if (props.finished) {
      await Promise.all(running.map((a: any) => a.end('default', props)));
    } else if (running.length) {
      await Promise.all(running.map((a: any) => a.update(props)));
    } else if (opts.inForeground) {
      m.activity.start(props, 'smoro://today');
    }
    m.now.updateSnapshot(nowWidgetProps(today, week, place));
    if (week) {
      const target = weekTargetMins();
      const sh = today.shift;
      m.week.updateSnapshot({
        week: hm(week.paidMins),
        of: `of ${fmtHours(target)}`,
        progress: Math.min(1, week.paidMins / target),
        today: !sh ? 'Not started' : done(today) && sh.finish.final != null ? `Off ${clock(sh.finish.final)}` : `On since ${clock(sh.start.final)}`,
      });
    }
  } catch {
    // Widgets are a nice-to-have.
  }
}
