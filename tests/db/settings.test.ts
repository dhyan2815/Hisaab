import { getSettings, hideRecentNote, restoreSettings, updateSettings } from '../../src/db/repo/settings';
import { settings } from '../../src/db/schema';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

let db: ReturnType<typeof createTestDb>;
beforeEach(() => { db = createTestDb(); });
afterEach(() => jest.useRealTimers());

test('creates the default row once, with deterministic id', () => {
  const s = getSettings(db, 'u1');
  expect(s).toMatchObject({
    id: presetId('u1', 'settings'), userId: 'u1', language: 'en', theme: 'system', balanceEnabled: 0,
    reminderEnabled: 1, reminderTime: '21:30', summaryEnabled: 1, onboarded: 0, dirty: 1,
  });
  getSettings(db, 'u1');
  expect(db.select().from(settings).all()).toHaveLength(1);
});

test('updateSettings patches, bumps updatedAt, marks dirty', () => {
  jest.useFakeTimers({ now: new Date('2026-11-28T08:00:00Z') });
  const before = getSettings(db, 'u1');
  jest.setSystemTime(new Date('2026-11-28T09:00:00Z'));
  const s = updateSettings(db, 'u1', { theme: 'dark', balanceEnabled: 1, openingBalanceRupees: 50000, balanceStartDate: '2026-11-01' });
  expect(s).toMatchObject({ theme: 'dark', balanceEnabled: 1, openingBalanceRupees: 50000, balanceStartDate: '2026-11-01', dirty: 1 });
  expect(s.updatedAt > before.updatedAt).toBe(true);
  expect(getSettings(db, 'u1').theme).toBe('dark');
});

test('hideRecentNote stores lowercased notes with the hide time and marks dirty', () => {
  jest.useFakeTimers({ now: new Date('2026-11-30T10:00:00Z') });
  hideRecentNote(db, 'u1', 'Chai');
  const s = hideRecentNote(db, 'u1', ' Petrol ');
  expect(JSON.parse(s.hiddenNotes!)).toEqual({ chai: '2026-11-30T10:00:00.000Z', petrol: '2026-11-30T10:00:00.000Z' });
  expect(s.dirty).toBe(1);
});

test('rejects bad reminder time and non-integer opening balance', () => {
  expect(() => updateSettings(db, 'u1', { reminderTime: '25:00' })).toThrow();
  expect(() => updateSettings(db, 'u1', { openingBalanceRupees: 1.5 })).toThrow();
});

test('pot openings (#19): integers and YYYY-MM-DD only', () => {
  const db = createTestDb();
  expect(updateSettings(db, 'u', { cashOpeningRupees: 325000, cashStartDate: '2026-11-15', onlineOpeningRupees: -500, onlineStartDate: '2026-11-01' }))
    .toMatchObject({ cashOpeningRupees: 325000, cashStartDate: '2026-11-15', onlineOpeningRupees: -500, onlineStartDate: '2026-11-01' });
  expect(() => updateSettings(db, 'u', { cashOpeningRupees: 1.5 })).toThrow();
  expect(() => updateSettings(db, 'u', { onlineOpeningRupees: 2.25 })).toThrow();
  expect(() => updateSettings(db, 'u', { cashStartDate: '15/11/2026' })).toThrow();
  expect(() => updateSettings(db, 'u', { onlineStartDate: '2026-11-1' })).toThrow();
});

test('restoreSettings stores the server row clean with its updatedAt; getSettings keeps it', () => {
  const server = { createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-20T00:00:00.000Z', deletedAt: null, language: 'gu', onboarded: 1, reminderTime: '22:00', balanceEnabled: 1 };
  restoreSettings(db, 'u1', { ...server, id: 'ignored', userId: 'ignored' });
  expect(getSettings(db, 'u1')).toMatchObject({ id: presetId('u1', 'settings'), userId: 'u1', ...server, dirty: 0 });
  expect(db.select().from(settings).all()).toHaveLength(1);
});
