import { inNotificationWindow, nextAllowedTime } from '../../src/notify/window';

const ist = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+05:30`);

test('the window is 09:00 up to, not including, 21:00 IST, whatever the device timezone', () => {
  expect(inNotificationWindow(ist('2026-12-17', '08:59'))).toBe(false);
  expect(inNotificationWindow(ist('2026-12-17', '09:00'))).toBe(true);
  expect(inNotificationWindow(ist('2026-12-17', '20:59'))).toBe(true);
  expect(inNotificationWindow(ist('2026-12-17', '21:00'))).toBe(false);
});

test('inside the window a notification is not delayed', () => {
  const now = ist('2026-12-17', '13:20');
  expect(nextAllowedTime(now)).toEqual(now);
});

test('before 09:00 it waits for 09:00 the same day; after 21:00 for 09:00 the next day', () => {
  expect(nextAllowedTime(ist('2026-12-17', '06:30'))).toEqual(ist('2026-12-17', '09:00'));
  expect(nextAllowedTime(ist('2026-12-17', '23:50'))).toEqual(ist('2026-12-18', '09:00'));
  expect(nextAllowedTime(ist('2026-12-31', '21:00'))).toEqual(ist('2027-01-01', '09:00'));
});
