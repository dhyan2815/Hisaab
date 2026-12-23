import {
  formatISTDate, formatISTTime, istDateTime, istMonthRange, prevMonth, toISTDate,
  toISTMonth, weekRows,
} from '../../src/lib/dates';

test('host TZ is UTC so IST logic is really exercised', () => {
  expect(new Date('2026-11-28T18:20:00Z').getDate()).toBe(28);
  expect(new Date('2026-11-28T18:20:00Z').getHours()).toBe(18);
});

test('toISTDate near midnight (Review Focus 1)', () => {
  expect(toISTDate(new Date('2026-11-28T18:20:00Z'))).toBe('2026-11-28'); // 23:50 IST
  expect(toISTDate(new Date('2026-11-28T18:31:00Z'))).toBe('2026-11-29'); // 00:01 IST
});

test('toISTMonth', () => {
  expect(toISTMonth(new Date('2026-11-30T18:31:00Z'))).toBe('2026-12');
  expect(toISTMonth(new Date('2026-11-30T18:20:00Z'))).toBe('2026-11');
});

test('istMonthRange', () => {
  expect(istMonthRange('2026-02')).toEqual({ startDate: '2026-02-01', endDate: '2026-02-28' });
  expect(istMonthRange('2028-02')).toEqual({ startDate: '2028-02-01', endDate: '2028-02-29' });
  expect(istMonthRange('2026-12')).toEqual({ startDate: '2026-12-01', endDate: '2026-12-31' });
});

test('format date/time', () => {
  expect(formatISTDate(new Date('2026-11-28T08:10:00Z'))).toBe('28 Nov 2026');
  expect(formatISTTime(new Date('2026-11-28T08:10:00Z'))).toBe('1:40 PM');
});

test('istDateTime', () => {
  expect(istDateTime('2026-12-01', '09:00').toISOString()).toBe('2026-12-01T03:30:00.000Z');
});

test('month arithmetic', () => {
  expect(prevMonth('2026-01')).toBe('2025-12');
});

test('msUntilNextISTMidnight (Home "today" rollover)', () => {
  const { msUntilNextISTMidnight } = require('../../src/lib/dates');
  expect(msUntilNextISTMidnight(new Date('2026-11-28T18:20:00Z'))).toBe(10 * 60 * 1000); // 23:50 IST
  expect(msUntilNextISTMidnight(new Date('2026-11-28T18:30:00Z'))).toBe(24 * 3600 * 1000); // exactly 00:00 IST
});

test('weekRows: rows of exactly 7, last row padded', () => {
  expect(weekRows([1, 2, 3, 4, 5, 6, 7, 8])).toEqual([[1, 2, 3, 4, 5, 6, 7], [8, null, null, null, null, null, null]]);
  expect(weekRows([])).toEqual([]);
});
