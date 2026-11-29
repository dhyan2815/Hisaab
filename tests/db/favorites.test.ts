import { seedPresets } from '../../src/db/seed';
import { createEntry, lastEntry, softDeleteEntry, type EntryInput } from '../../src/db/repo/entries';
import {
  createFavorite, entryFromFavorite, listFavorites, softDeleteFavorite, updateFavorite,
} from '../../src/db/repo/favorites';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

const food = presetId('u1', 'cat:food');
const cash = presetId('u1', 'mode:cash');
const chai = { label: 'Chai', type: 'expense' as const, amountRupees: 2000, categoryId: food, paymentModeId: cash, note: 'tapri' };

let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
});
afterEach(() => jest.useRealTimers());

test('favorite CRUD round-trip keeps sync flags', () => {
  jest.useFakeTimers({ now: new Date('2026-11-28T08:00:00Z') });
  const f = createFavorite(db, 'u1', chai);
  expect(f).toMatchObject({ ...chai, userId: 'u1', dirty: 1, deletedAt: null });
  expect(listFavorites(db).map((x) => x.id)).toEqual([f.id]);

  jest.setSystemTime(new Date('2026-11-28T09:00:00Z'));
  const u = updateFavorite(db, f.id, { label: 'Masala chai', amountRupees: 2500 });
  expect(u).toMatchObject({ label: 'Masala chai', amountRupees: 2500, dirty: 1 });
  expect(u.updatedAt > f.updatedAt).toBe(true);

  softDeleteFavorite(db, f.id);
  expect(listFavorites(db)).toHaveLength(0);
});

test('favorite validation: amount, note, label', () => {
  expect(() => createFavorite(db, 'u1', { ...chai, amountRupees: 0 })).toThrow();
  expect(() => createFavorite(db, 'u1', { ...chai, amountRupees: 1.5 })).toThrow();
  expect(() => createFavorite(db, 'u1', { ...chai, note: 'x'.repeat(201) })).toThrow();
  expect(() => createFavorite(db, 'u1', { ...chai, label: '  ' })).toThrow();
  const f = createFavorite(db, 'u1', chai);
  expect(() => updateFavorite(db, f.id, { label: '' })).toThrow();
});

test('entryFromFavorite keeps amount/category/mode/note and uses now', () => {
  const f = createFavorite(db, 'u1', chai);
  const now = new Date('2026-11-28T13:40:00Z');
  expect(entryFromFavorite(f, now)).toEqual({
    type: 'expense', amountRupees: 2000, categoryId: food, paymentModeId: cash, note: 'tapri', occurredAt: now,
  });
});

describe('lastEntry', () => {
  const base: EntryInput = { type: 'expense', amountRupees: 100, occurredAt: new Date('2026-11-28T05:00:00Z'), categoryId: food, paymentModeId: cash };

  test('null when nothing logged', () => expect(lastEntry(db)).toBeNull());

  test('is the last one logged, not the newest occurredAt', () => {
    jest.useFakeTimers({ now: new Date('2026-11-28T08:00:00Z') });
    createEntry(db, 'u1', base);
    jest.setSystemTime(new Date('2026-11-28T08:01:00Z'));
    const back = createEntry(db, 'u1', { ...base, occurredAt: new Date('2026-11-01T05:00:00Z') });
    expect(lastEntry(db)?.id).toBe(back.id);
  });

  test('ignores deleted entries', () => {
    jest.useFakeTimers({ now: new Date('2026-11-28T08:00:00Z') });
    const a = createEntry(db, 'u1', base);
    jest.setSystemTime(new Date('2026-11-28T08:01:00Z'));
    const b = createEntry(db, 'u1', base);
    softDeleteEntry(db, b.id);
    expect(lastEntry(db)?.id).toBe(a.id);
  });
});
