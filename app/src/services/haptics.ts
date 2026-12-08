import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Small taps under the finger. Silent on the web preview.

const on = Platform.OS === 'ios';

export const tap = () => {
  if (on) void Haptics.selectionAsync().catch(() => {});
};

export const saved = () => {
  if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
