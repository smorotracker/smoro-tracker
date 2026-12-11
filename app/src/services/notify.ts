import { workWeek } from '../engine/workWeek';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { shiftAlert } from '../engine/insights';
import { DayResult } from '../engine/types';
import { clockOffFromReminder, setupClockCategory } from './clock';
import { answerWholesaler, setupWholesalerCategory } from './wholesalers';
import { answerBreakFromNotification, setupBreakCategory } from './breaks';
import { makeStore, Settings } from './store';

// Rule 3: home before 3pm -> ask once "finishing early today?"

export const EARLY_CATEGORY = 'early-home';

export async function setupNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  await Notifications.setNotificationCategoryAsync(EARLY_CATEGORY, [
    { identifier: 'yes', buttonTitle: 'Yes, finished', options: { opensAppToForeground: false } },
    { identifier: 'no', buttonTitle: 'No', options: { opensAppToForeground: false } },
  ]);
  await setupClockCategory();
  await setupWholesalerCategory();
  await setupBreakCategory();
}

export async function requestNotificationPermission() {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/** Ask once per day. */
export async function askEarlyHome(day: string, demo: boolean) {
  const store = makeStore(demo);
  const meta = await store.getMeta(day);
  if (meta.earlyAsked) return;
  await store.saveMeta(day, { ...meta, earlyAsked: true });
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "You're home early",
      body: 'Are you finishing early today?',
      categoryIdentifier: EARLY_CATEGORY,
      data: { day },
    },
    trigger: null,
  });
}

export async function answerEarlyHome(day: string, demo: boolean, answer: 'yes' | 'no') {
  const store = makeStore(demo);
  const meta = await store.getMeta(day);
  await store.saveMeta(day, { ...meta, earlyAsked: true, earlyAnswer: answer });
}

/** Handle the Yes/No buttons on the notification. */
export function listenForAnswers(demo: () => boolean, onAnswered: () => void) {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener(async (res) => {
    const day = res.notification.request.content.data?.day as string | undefined;
    const id = res.actionIdentifier;
    const left = res.notification.request.content.data?.left as number | undefined;
    if (day && id === 'clockoff' && left) {
      await clockOffFromReminder(day, left, demo());
      return onAnswered();
    }
    const wsId = res.notification.request.content.data?.wsId as string | undefined;
    if (wsId && (id === 'ws-yes' || id === 'ws-no')) {
      const saved = await answerWholesaler(wsId, id === 'ws-yes', demo());
      // A new saved place needs its geofence. Loaded here to keep tracking.ts out of this file's imports.
      if (saved) await require('./tracking').refreshFences().catch(() => {});
      return onAnswered();
    }
    const breakId = res.notification.request.content.data?.breakId as string | undefined;
    if (day && breakId && (id === 'brk-yes' || id === 'brk-no')) {
      await answerBreakFromNotification(day, breakId, id === 'brk-yes', demo());
      return onAnswered();
    }
    if (!day || (id !== 'yes' && id !== 'no')) return;
    await answerEarlyHome(day, demo(), id);
    onAnswered();
  });
  return () => sub.remove();
}

// Weekly nudge on the last day of the pay week (Wednesday), so nothing wrong reaches a payslip.
const WEEK_CHECK_ID = 'week-check';

export async function setWeekReminder(on: boolean) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(WEEK_CHECK_ID);
    if (!on || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.scheduleNotificationAsync({
      identifier: WEEK_CHECK_ID,
      content: { title: 'Pay week ends today', body: 'Take 10 seconds to check your hours in Smoro.' },
      // Last day of the pay week, 5 pm. Expo counts 1 = Sunday.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: ((workWeek().startDay + 6) % 7) + 1, hour: 17, minute: 0 },
    });
  } catch {
    // Not allowed or not supported: the reminder is a nice-to-have.
  }
}

/** "On since 6:15am" and "Off at 2:14pm · 7h 29m today", once each a day. Real tracking only. */
export async function sendShiftAlert(today: DayResult, settings: Settings) {
  if (settings.demo || !settings.shiftAlerts) return;
  const store = makeStore(false);
  const meta = await store.getMeta(today.day);
  const a = shiftAlert(today, { on: meta.onSent, off: meta.offSent });
  if (!a) return;
  // Mark first so two quick wake-ups can't send it twice.
  await store.saveMeta(today.day, { ...meta, onSent: true, ...(a.kind === 'off' ? { offSent: true } : {}) });
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({ content: { title: a.title, body: a.body, data: { day: today.day } }, trigger: null }).catch(() => {});
}
