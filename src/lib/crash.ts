import * as Sentry from '@sentry/react-native';

/** Drizzle's "Failed query" message carries the bound values: notes, amounts, names. */
export function scrubMessage(message: string): string {
  const at = message.indexOf('Failed query:');
  return at < 0 ? message : `${message.slice(0, at)}Failed query`;
}

export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  if (event.message) event.message = scrubMessage(event.message);
  for (const e of event.exception?.values ?? []) {
    if (e.value) e.value = scrubMessage(e.value);
  }
  delete event.extra;
  return event;
}

export function initCrashReporting() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return; // dev, Jest, agent testers: off
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    // Breadcrumbs can carry console text and on-screen labels (amounts), and native ones skip beforeSend.
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
  });
}
