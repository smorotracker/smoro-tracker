// Keeps the Lock Screen Live Activity and the Home Screen widget in step with today.
// iPhone only, real tracking only. Everything is best-effort: a failure never touches tracking.
//
// Limits (iOS, not ours):
// - A Live Activity can only START while Smoro is open. Updates and ending work from the background.
//   So it appears the first time you open Smoro during a shift, then keeps itself up to date.
// - iOS removes a Live Activity after 8 hours on screen (12 on the Lock Screen).
import { Platform } from 'react-native';
import { fmtTime } from '../engine/time';
import type { DayResult } from '../engine/types';
import type { WeekSummary } from '../engine/week';
import { clock as themeClock, hm } from '../theme';
import type { ShiftActivityProps } from '../widgets/ShiftActivity';

const on = Platform.OS === 'ios';
const clock = (t: number) => themeClock(fmtTime(t));

function mods() {
  // Loaded lazily so web and tests never touch the native module.
  return {
    activity: require('../widgets/ShiftActivity').default,
    widget: require('../widgets/WeekWidget').default,
  };
}

export function liveProps(today: DayResult): ShiftActivityProps | null {
  const sh = today.shift;
  if (!sh) return null;
  const startRow = today.rows.find((r) => r.arrive === sh.start.auto);
  const base = { since: clock(sh.start.final), startMs: sh.start.final, site: startRow ? `On at ${startRow.label}` : 'At work' };
  if (sh.finish.final != null) return { ...base, finished: `Off at ${clock(sh.finish.final)} · ${hm(today.paidMins)}` };
  return base;
}

/** Call after today is worked out. inForeground: true only from the app screen (iOS rule for starting). */
export async function syncLiveStatus(today: DayResult, week: WeekSummary | null, opts: { demo: boolean; inForeground: boolean }) {
  if (!on || opts.demo) return;
  try {
    const { activity, widget } = mods();
    const props = liveProps(today);
    const running = activity.getInstances();
    if (!props) {
      await Promise.all(running.map((a: any) => a.end('immediate')));
    } else if (props.finished) {
      await Promise.all(running.map((a: any) => a.end('default', props)));
    } else if (running.length) {
      await Promise.all(running.map((a: any) => a.update(props)));
    } else if (opts.inForeground) {
      activity.start(props, 'smoro://today');
    }
    if (week) {
      const target = 38 * 60;
      const sh = today.shift;
      widget.updateSnapshot({
        week: hm(week.paidMins),
        of: 'of 38h',
        progress: Math.min(1, week.paidMins / target),
        today: !sh ? 'Not started' : sh.finish.final != null ? `Off ${clock(sh.finish.final)}` : `On since ${clock(sh.start.final)}`,
      });
    }
  } catch {
    // Widgets are a nice-to-have.
  }
}
