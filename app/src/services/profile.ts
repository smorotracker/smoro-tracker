// Profile photo and Face ID lock. Both stay on this phone: Smoro has no accounts or servers.
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/** Pick a square photo from the library. Returns a data URI, or null if cancelled. */
export async function pickPhoto(): Promise<string | null> {
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.3, base64: true });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return null;
    return a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri;
  } catch {
    return null;
  }
}

/** Can this phone lock the app with Face ID (or its passcode)? */
export async function canLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

/** Ask for Face ID. Falls back to the phone passcode so nobody gets locked out of their hours. */
export async function unlock(): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Smoro' });
    return r.success;
  } catch {
    return false;
  }
}
