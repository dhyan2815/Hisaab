import type { Settings } from '../db/schema';
import i18n from '../i18n';
import { istDateTime, toISTDate } from '../lib/dates';
import type { Scheduler } from './scheduler';

export const REMINDER_ID = 'daily-reminder';

/** "HH:mm" IST → device-local hour/minute (daily triggers fire on the device clock). */
export function istTimeToLocal(hhmm: string, now: Date): { hour: number; minute: number } {
  const d = istDateTime(toISTDate(now), hhmm);
  return { hour: d.getHours(), minute: d.getMinutes() };
}

export async function scheduleDailyReminder(settings: Settings, scheduler: Scheduler): Promise<void> {
  await scheduler.cancel(REMINDER_ID);
  if (!settings.reminderEnabled) return;
  await scheduler.schedule(REMINDER_ID, i18n.t('reminder.title'), i18n.t('reminder.body'), istTimeToLocal(settings.reminderTime, new Date()));
}
