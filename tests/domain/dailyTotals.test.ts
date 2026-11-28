import { dailyTotals } from '../../src/domain/reports';
import { mondayOffset, toISTHourMinute } from '../../src/lib/dates';

const e = (occurredDate: string, type: 'expense' | 'income', amountPaise: number) => ({ occurredDate, type, amountPaise });

test('every day of the month is present, zeros included', () => {
  const t = dailyTotals([], '2026-02');
  expect(Object.keys(t)).toHaveLength(28);
  expect(t['2026-02-01']).toEqual({ inPaise: 0, outPaise: 0 });
  expect(t['2026-02-28']).toEqual({ inPaise: 0, outPaise: 0 });
});

test('income and expense on the same date are summed separately; outside month ignored', () => {
  const t = dailyTotals([
    e('2026-11-28', 'expense', 32000), e('2026-11-28', 'expense', 2000), e('2026-11-28', 'income', 500000),
    e('2026-10-31', 'expense', 999), e('2026-12-01', 'income', 999),
  ], '2026-11');
  expect(Object.keys(t)).toHaveLength(30);
  expect(t['2026-11-28']).toEqual({ inPaise: 500000, outPaise: 34000 });
  expect(Object.values(t).reduce((s, m) => s + m.inPaise + m.outPaise, 0)).toBe(534000);
});

test('mondayOffset: blanks before the 1st in a Monday-first grid', () => {
  expect(mondayOffset('2026-11')).toBe(6); // 1 Nov 2026 is a Sunday
  expect(mondayOffset('2026-06')).toBe(0); // 1 Jun 2026 is a Monday
  expect(mondayOffset('2026-02')).toBe(6); // 1 Feb 2026 is a Sunday
});

test('toISTHourMinute uses IST wall clock on a UTC device', () => {
  expect(toISTHourMinute(new Date('2026-11-28T18:20:00Z'))).toBe('23:50');
});

test('nextMonth wraps the year; formatMonthLabel', () => {
  const { nextMonth, formatMonthLabel } = require('../../src/lib/dates');
  expect(nextMonth('2026-12')).toBe('2027-01');
  expect(nextMonth('2026-09')).toBe('2026-10');
  expect(formatMonthLabel('2026-11')).toBe('November 2026');
});
