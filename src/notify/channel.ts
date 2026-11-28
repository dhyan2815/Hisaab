import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { haptic } from '../ui/haptics';

export const CHANNEL_ID = 'default';

// Show alerts while the app is open too (budget alerts fire right after Save).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let channelReady: Promise<unknown> | null = null;
/** Android 8+ needs a channel before anything is shown. Idempotent. */
export function ensureChannel(): Promise<unknown> {
  channelReady ??= Platform.OS === 'android'
    ? Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: 'Hisaab', importance: Notifications.AndroidImportance.DEFAULT })
    : Promise.resolve();
  return channelReady;
}

/** Asks once if undetermined; true when notifications may be shown. */
export async function ensurePermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Production `notify` for budget alerts: immediate local notification + warning haptic. */
export async function notifyNow(title: string, body: string): Promise<void> {
  await ensureChannel();
  haptic('warning');
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null });
}
