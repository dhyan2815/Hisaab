import { addDays, istDateTime, toISTDate, toISTHourMinute } from '../lib/dates';

/** Notifications are only shown between these IST times: 09:00 up to, not including, 21:00. */
export const WINDOW_START = '09:00';
export const WINDOW_END = '21:00';

export function inNotificationWindow(now: Date): boolean {
  const hm = toISTHourMinute(now);
  return hm >= WINDOW_START && hm < WINDOW_END;
}

/** When a notification wanted at `now` may be shown: now inside the window, else the next 09:00 IST. */
export function nextAllowedTime(now: Date): Date {
  if (inNotificationWindow(now)) return now;
  const today = toISTDate(now);
  const day = toISTHourMinute(now) < WINDOW_START ? today : addDays(today, 1);
  return istDateTime(day, WINDOW_START);
}
