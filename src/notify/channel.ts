import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { haptic } from '../ui/haptics';
import type { Scheduler } from './scheduler';

export const CHANNEL_ID = 'default';
/** Midnight Ledger primary: Android tints the small icon and actions with it (S34). */
export const ACCENT = '#3446E6';

// Show alerts while the app is open too (budget alerts fire right after Save).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let channelReady: Promise<unknown> | null = null;
/** Android 8+ needs a channel before anything is shown. Idempotent. */
export function ensureChannel(): Promise<unknown> {
  channelReady ??= Platform.OS === 'android'
    ? Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: 'Hisaab', importance: Notifications.AndroidImportance.DEFAULT, lightColor: ACCENT })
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
  await Notifications.scheduleNotificationAsync({ content: { title, body, color: ACCENT }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null });
}

/** Prod Scheduler over expo-notifications: `id` is the notification identifier, so re-scheduling replaces. */
export const expoScheduler: Scheduler = {
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
  async schedule(id, title, body, trigger) {
    await ensureChannel();
    const channelId = CHANNEL_ID;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, color: ACCENT },
      trigger: trigger instanceof Date
        ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger, channelId }
        : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: trigger.hour, minute: trigger.minute, channelId },
    });
  },
};
