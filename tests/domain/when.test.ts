import { toISTDate, toISTHourMinute } from '../../src/lib/dates';
import {
  agoLabel, atTimeOnDay, dayChips, isFuture, latestAllowed, monthCells, offsetFromNow, stepClock, withDay, withTime,
} from '../../src/domain/when';

// 2026-11-30 23:50 IST = 18:20 UTC; the device clock is UTC (tests/setup.ts).
const now = new Date('2026-11-30T18:20:00Z');

test('23:50 IST on a UTC device stays on the IST day', () => {
  expect(toISTDate(now)).toBe('2026-11-30');
  const { value, future } = withTime(now, 11, 50, true, now);
  expect(value.getTime()).toBe(now.getTime());
  expect(future).toBe(false);
  expect(toISTDate(value)).toBe('2026-11-30');
});

test('offset crosses IST midnight', () => {
  const early = new Date('2026-11-30T18:35:00Z'); // 00:05 IST 1 Dec
  const d = offsetFromNow(early, 15);
  expect(toISTDate(d)).toBe('2026-11-30');
  expect(toISTHourMinute(d)).toBe('23:50');
});

test('meal chip in the future is flagged', () => {
  const morning = new Date('2026-11-30T05:00:00Z'); // 10:30 IST
  expect(isFuture(atTimeOnDay(morning, '13:00'), morning)).toBe(true);
  expect(isFuture(atTimeOnDay(morning, '09:00'), morning)).toBe(false);
  expect(toISTHourMinute(atTimeOnDay(morning, '13:00'))).toBe('13:00');
});

test('typed future time is flagged, 11:59 PM blocked at 23:50', () => {
  expect(withTime(now, 11, 59, true, now).future).toBe(true);
  expect(withTime(now, 12, 5, false, now).value.getTime()).toBe(new Date('2026-11-29T18:35:00Z').getTime()); // 00:05 IST
  expect(withTime(now, 11, 59, true).future).toBe(false); // no limit
});

test('picking today keeps a past time and pulls a future one back', () => {
  const yesterdayLate = new Date('2026-11-29T18:25:00Z'); // 23:55 IST 29 Nov
  expect(withDay(yesterdayLate, '2026-11-30', now).getTime()).toBe(now.getTime());
  const lunch = new Date('2026-11-30T07:30:00Z'); // 13:00 IST
  expect(toISTHourMinute(withDay(lunch, '2026-11-28', now))).toBe('13:00');
  expect(toISTDate(withDay(lunch, '2026-11-28', now))).toBe('2026-11-28');
});

test('stored future value stays selectable', () => {
  const stored = new Date('2026-12-02T06:00:00Z');
  const max = latestAllowed(now, stored);
  expect(max).toBe(stored);
  expect(isFuture(stored, max)).toBe(false);
  expect(latestAllowed(now, new Date('2026-01-01'))).toBe(now);
  expect(monthCells('2026-12', '2026-11-30', toISTDate(max)).find((c) => c.ymd === '2026-12-02')?.disabled).toBe(false);
});

test('day chips', () => {
  const chips = dayChips('2026-11-30');
  expect(chips).toHaveLength(7);
  expect(chips[0]).toEqual({ ymd: '2026-11-30', kind: 'today' });
  expect(chips[1]).toEqual({ ymd: '2026-11-29', kind: 'yesterday' });
  expect(chips[2]).toEqual({ ymd: '2026-11-28', kind: 'sat' });
  expect(chips[6].ymd).toBe('2026-11-24');
});

test('month grid: Monday first, future disabled, today marked', () => {
  const cells = monthCells('2026-11', '2026-11-20', '2026-11-20');
  // 1 Nov 2026 is a Sunday → 6 blanks.
  expect(cells.slice(0, 6).every((c) => c.ymd === null)).toBe(true);
  expect(cells[6].ymd).toBe('2026-11-01');
  expect(cells).toHaveLength(36);
  expect(cells.find((c) => c.isToday)?.ymd).toBe('2026-11-20');
  expect(cells.find((c) => c.ymd === '2026-11-21')?.disabled).toBe(true);
  expect(cells.find((c) => c.ymd === '2026-11-20')?.disabled).toBe(false);
  expect(monthCells('2026-12', '2026-11-20', '2026-11-20').every((c) => c.disabled)).toBe(true);
  expect(monthCells('2026-12', '2026-11-20').some((c) => c.disabled && c.ymd)).toBe(false);
});

test('leap year and month length', () => {
  expect(monthCells('2028-02', '2028-02-01').filter((c) => c.ymd)).toHaveLength(29);
  expect(monthCells('2027-02', '2027-02-01').filter((c) => c.ymd)).toHaveLength(28);
  expect(monthCells('2026-04', '2026-04-01').filter((c) => c.ymd)).toHaveLength(30);
});

test('ago label', () => {
  expect(agoLabel(now, now)).toEqual({ key: 'now', count: 0 });
  expect(agoLabel(now, new Date(now.getTime() + 60_000))).toEqual({ key: 'now', count: 0 });
  expect(agoLabel(now, offsetFromNow(now, 45))).toEqual({ key: 'minutes', count: 45 });
  expect(agoLabel(now, offsetFromNow(now, 125))).toEqual({ key: 'hours', count: 2 });
  expect(agoLabel(now, offsetFromNow(now, 3 * 1440 + 10))).toEqual({ key: 'days', count: 3 });
});

test('stepClock wraps each field on its own, no carry', () => {
  expect(stepClock('h', 12, 5, 1)).toEqual({ h12: 1, min: 5 });
  expect(stepClock('h', 1, 5, -1)).toEqual({ h12: 12, min: 5 });
  expect(stepClock('h', 11, 5, 1)).toEqual({ h12: 12, min: 5 });
  expect(stepClock('m', 9, 59, 1)).toEqual({ h12: 9, min: 0 });
  expect(stepClock('m', 9, 0, -1)).toEqual({ h12: 9, min: 59 });
  expect(stepClock('m', 9, 30, 1)).toEqual({ h12: 9, min: 31 });
});
