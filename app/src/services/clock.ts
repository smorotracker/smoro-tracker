// Clock on / clock off by hand (codie, 10 Dec 2026).
// Your times win for that shift. GPS keeps running quietly and only reminds you if you leave
// work while still clocked on. Stored as normal edits (overrides), so Fix times can change them.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fmtTime } from '../engine/time';
import type { AddedStop, DayResult, Overrides } from '../engine/types';
import { clock } from '../theme';
import { makeStore, Settings } from './store';

export const CLOCK_CATEGORY = 'clock-check';
const LONG_SHIFT_ID = 'clock-long-shift';
const LONG_SHIFT_HOURS = 10;
const t = (ms: number) => clock(fmtTime(ms));

export function clockOnOverrides(o: Overrides, now: number): Overrides {
  const n: Overrides = { ...o, start: { value: now, autoAtEdit: now, at: now }, open: { at: now } };
  delete n.finish;
  return n;
}

export function clockOffOverrides(o: Overrides, at: number, autoFinish: number | null, now = Date.now()): Overrides {
  const n: Overrides = { ...o, finish: { value: at, autoAtEdit: autoFinish ?? at, at: now } };
  delete n.open;
  return n;
}

/** Start a break by hand. Does nothing if one is already going. */
export function breakStartOverrides(o: Overrides, at: number): Overrides | null {
  const list = o.breaks ?? [];
  if (list.some((b) => b.end === undefined)) return null;
  return { ...o, breaks: [...list, { start: at }] };
}

/** End the break that's going. Does nothing if none is. */
export function breakEndOverrides(o: Overrides, at: number): Overrides | null {
  const list = o.breaks ?? [];
  const i = list.findIndex((b) => b.end === undefined);
  if (i < 0 || at < list[i].start) return null;
  return { ...o, breaks: list.map((b, j) => (j === i ? { ...b, end: at } : b)) };
}

/** A break added after the fact (Fix times). It replaces any hand break it overlaps,
 *  and drops a typed break length, so the real break counts. Null if the times are wrong. */
export function breakAddOverrides(o: Overrides, start: number, end: number): Overrides | null {
  if (!(end > start)) return null;
  const list = (o.breaks ?? []).filter((b) => b.end === undefined || !(b.start < end && start < b.end));
  const next: Overrides = { ...o, breaks: [...list, { start, end }].sort((x, y) => x.start - y.start) };
  delete next.lunchMins;
  return next;
}

/** Remove a break you added (by its start). */
export function breakRemoveOverrides(o: Overrides, start: number): Overrides {
  return { ...o, breaks: (o.breaks ?? []).filter((b) => b.start !== start) };
}

/** "Were you on break?" Yes / No, or "Not a break" on a stop Smoro logged. */
export function breakAnswerOverrides(o: Overrides, rowId: string, a: 'yes' | 'no'): Overrides {
  return { ...o, breakAnswers: { ...o.breakAnswers, [rowId]: a } };
}

/** A nudge if a hand clock-on runs past 10 hours (works with GPS off too). */
export async function setLongShiftReminder(clockedOnAt: number | null) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(LONG_SHIFT_ID);
    if (clockedOnAt === null) return;
    const when = clockedOnAt + LONG_SHIFT_HOURS * 3600_000;
    if (when <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: LONG_SHIFT_ID,
      content: { title: 'Still clocked on?', body: `You clocked on at ${t(clockedOnAt)}. Open Smoro to clock off.` },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(when) },
    });
  } catch {
    // Reminders are a nice-to-have.
  }
}

/** GPS saw you leave work while clocked on: ask once, with a one-tap "Clock off then". */
export async function remindIfLeftWhileOn(today: DayResult, settings: Settings) {
  if (!today.clockedOn || today.leftWhileOn === undefined) return;
  const store = makeStore(settings.demo);
  const meta = await store.getMeta(today.day);
  if (meta.leftReminded) return;
  await store.saveMeta(today.day, { ...meta, leftReminded: true });
  if (Platform.OS === 'web' || settings.demo) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Still clocked on?',
      body: `Smoro saw you leave work at ${t(today.leftWhileOn)}.`,
      categoryIdentifier: CLOCK_CATEGORY,
      data: { day: today.day, left: today.leftWhileOn },
    },
    trigger: null,
  }).catch(() => {});
}

/** Buttons for the reminder. */
export async function setupClockCategory() {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync(CLOCK_CATEGORY, [
    { identifier: 'clockoff', buttonTitle: 'Clock off then', options: { opensAppToForeground: false } },
    { identifier: 'still', buttonTitle: 'Still working', options: { opensAppToForeground: false } },
  ]).catch(() => {});
}

/** "Clock off then" from the notification: finish = when GPS saw you leave. */
export async function clockOffFromReminder(day: string, left: number, demo: boolean) {
  const store = makeStore(demo);
  const o = await store.getOverrides(day);
  if (!o.open) return;
  await store.saveOverrides(day, clockOffOverrides(o, left, left));
  await setLongShiftReminder(null);
}

/** A stop added by holding on the map. Times must make sense; it replaces any added stop it overlaps. */
export function addStopOverrides(o: Overrides, s: AddedStop): Overrides | null {
  if (!(s.leave > s.arrive)) return null;
  const list = (o.addedStops ?? []).filter((x) => !(x.arrive < s.leave && s.arrive < x.leave));
  return { ...o, addedStops: [...list, s].sort((a, b) => a.arrive - b.arrive) };
}

/** Take an added stop away again (by its arrive time). */
export function removeStopOverrides(o: Overrides, arrive: number): Overrides {
  return { ...o, addedStops: (o.addedStops ?? []).filter((x) => x.arrive !== arrive) };
}
