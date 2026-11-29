import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import { updateSettings } from '../../src/db/repo/settings';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { istDateTime } from '../../src/lib/dates';
import { widgetData } from '../../src/widget/widgetData';
import { createTestDb } from '../db/testDb';

const now = istDateTime('2026-11-28', '13:40'); // device TZ is UTC in tests
const add = (db: ReturnType<typeof createTestDb>, date: string, time: string, amountPaise: number, type: 'expense' | 'income' = 'expense') =>
  createEntry(db, 'u', { type, amountPaise, occurredAt: istDateTime(date, time), categoryId: 'c', paymentModeId: 'm' });

test('sums only IST-today and IST-this-month expenses', () => {
  const db = createTestDb();
  add(db, '2026-11-28', '00:05', 40000);
  add(db, '2026-11-28', '12:00', 24000);
  add(db, '2026-11-27', '23:50', 1000_00); // yesterday IST (still 27 Nov on a UTC clock too, but 18:20Z)
  add(db, '2026-11-28', '09:00', 5000_00, 'income');
  softDeleteEntry(db, add(db, '2026-11-28', '10:00', 7700).id);
  add(db, '2026-10-31', '23:59', 999_00);
  add(db, '2026-12-01', '00:01', 555_00); // next month
  expect(widgetData(db, now)).toEqual({ todayOutPaise: 64000, monthOutPaise: 164000 });
});

test('23:50 IST on the 28th counts as the 28th even though it is the 28th 18:20 UTC', () => {
  const db = createTestDb();
  add(db, '2026-11-28', '23:50', 100);
  expect(widgetData(db, istDateTime('2026-11-28', '23:55')).todayOutPaise).toBe(100);
  expect(widgetData(db, istDateTime('2026-11-29', '00:10')).todayOutPaise).toBe(0);
});

describe('cash/online split (#19)', () => {
  const setup = (potsEnabled: number) => {
    const db = createTestDb();
    seedPresets(db, 'u');
    updateSettings(db, 'u', { potsEnabled });
    const at = istDateTime('2026-11-10', '12:00');
    const mk = (mode: string, amountPaise: number, type: 'expense' | 'income' = 'expense') =>
      createEntry(db, 'u', { type, amountPaise, occurredAt: at, categoryId: 'c', paymentModeId: presetId('u', `mode:${mode}`) });
    mk('cash', 10000);
    mk('upi', 30000);
    mk('credit_card', 5000);
    mk('cash', 99900, 'income');
    return db;
  };
  test('pots on: month expenses by pot, income excluded, credit card counts as online', () => {
    expect(widgetData(setup(1), now).monthByPot).toEqual({ cash: 10000, online: 35000 });
  });
  test('pots off: no split', () => {
    expect(widgetData(setup(0), now).monthByPot).toBeUndefined();
  });
});
