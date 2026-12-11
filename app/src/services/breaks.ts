// "Were you on break?": a notification with Yes / No for a stop outside your usual break
// time (Profile › Breaks › Spot breaks). Asked once per stop. The Workday card asks too.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fmtTime } from '../engine/time';
import type { DayResult } from '../engine/types';
import { clock } from '../theme';
import { breakAnswerOverrides } from './clock';
import { makeStore, Settings } from './store';

export const BREAK_CATEGORY = 'break-ask';

export async function setupBreakCategory() {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync(BREAK_CATEGORY, [
    { identifier: 'brk-yes', buttonTitle: 'Yes, on break', options: { opensAppToForeground: false } },
    { identifier: 'brk-no', buttonTitle: 'No, working', options: { opensAppToForeground: false } },
  ]).catch(() => {});
}

/** Send "Were you on break?" once for each new stop that needs it. */
export async function askBreaks(today: DayResult, settings: Settings) {
  if (!today.breakAsks.length || settings.demo || Platform.OS === 'web') return;
  const store = makeStore(false);
  const meta = await store.getMeta(today.day);
  const asked = new Set(meta.breakAsked ?? []);
  const fresh = today.breakAsks.filter((r) => !asked.has(r.id));
  if (!fresh.length) return;
  await store.saveMeta(today.day, { ...meta, breakAsked: [...asked, ...fresh.map((r) => r.id)] });
  for (const r of fresh) {
    const when = r.arrive !== undefined && r.leave !== undefined ? `${clock(fmtTime(r.arrive))} – ${clock(fmtTime(r.leave))}` : 'just now';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Were you on break?',
        body: `You stopped ${when}. Tap Yes and it comes off your hours.`,
        categoryIdentifier: BREAK_CATEGORY,
        data: { day: today.day, breakId: r.id },
      },
      trigger: null,
    }).catch(() => {});
  }
}

/** Yes / No from the notification. */
export async function answerBreakFromNotification(day: string, rowId: string, yes: boolean, demo: boolean) {
  const store = makeStore(demo);
  await store.saveOverrides(day, breakAnswerOverrides(await store.getOverrides(day), rowId, yes ? 'yes' : 'no'));
}
