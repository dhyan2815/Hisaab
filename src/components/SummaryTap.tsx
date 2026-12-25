import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { summaryMonth } from '../notify/monthlySummary';

/**
 * Tapping the monthly summary opens Reports on the month it is about (#103), whether the app was closed or open.
 * Draws nothing. Native only: expo-notifications has no taps on web and throws there.
 */
export function SummaryTap() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const month = response && summaryMonth(response.notification.request.identifier);
    if (!month) return;
    Notifications.clearLastNotificationResponse(); // handled: a later remount must not open it again
    router.navigate({ pathname: '/reports', params: { month } });
  }, [response]);
  return null;
}
