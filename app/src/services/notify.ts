import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { makeStore } from './store';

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
    if (!day || (id !== 'yes' && id !== 'no')) return;
    await answerEarlyHome(day, demo(), id);
    onAnswered();
  });
  return () => sub.remove();
}
