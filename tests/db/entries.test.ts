import { entries } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import {
  createEntry, listEntries, restoreEntry, softDeleteEntry, updateEntry, type EntryInput,
} from '../../src/db/repo/entries';
import { cardFilter } from '../../src/domain/home';
import { applyPot } from '../../src/domain/pots';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

const food = presetId('u1', 'cat:food');
const fuel = presetId('u1', 'cat:fuel');
const upi = presetId('u1', 'mode:upi');
const cash = presetId('u1', 'mode:cash');
const base: EntryInput = {
  type: 'expense', amountRupees: 32000, occurredAt: new Date('2026-11-28T08:10:00Z'), categoryId: food, paymentModeId: upi,
};

let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
});

test('createEntry stores IST date and dirty flag', () => {
  const e = createEntry(db, 'u1', { ...base, occurredAt: new Date('2026-11-28T18:20:00Z') });
  expect(e.occurredDate).toBe('2026-11-28');
  expect(e.dirty).toBe(1);
  expect(e.userId).toBe('u1');
  expect(e.note).toBeNull();
});

test('rejects amount <= 0, non-integer amount, and note > 200 chars', () => {
  expect(() => createEntry(db, 'u1', { ...base, amountRupees: 0 })).toThrow();
  expect(() => createEntry(db, 'u1', { ...base, amountRupees: -5 })).toThrow();
  expect(() => createEntry(db, 'u1', { ...base, amountRupees: 1.5 })).toThrow();
  expect(() => createEntry(db, 'u1', { ...base, note: 'x'.repeat(201) })).toThrow();
  expect(createEntry(db, 'u1', { ...base, note: 'x'.repeat(200) }).note).toHaveLength(200);
});

test('updateEntry recomputes IST date, marks dirty, bumps updatedAt', () => {
  const e = createEntry(db, 'u1', base);
  const u = updateEntry(db, e.id, { occurredAt: new Date('2026-11-30T18:31:00Z'), amountRupees: 100 });
  expect(u.occurredDate).toBe('2026-12-01');
  expect(u.amountRupees).toBe(100);
  expect(u.dirty).toBe(1);
  expect(u.updatedAt >= e.updatedAt).toBe(true);
  expect(() => updateEntry(db, e.id, { amountRupees: 0 })).toThrow();
});

test('softDelete hides, restore brings back', () => {
  const e = createEntry(db, 'u1', base);
  expect(listEntries(db)).toHaveLength(1);
  softDeleteEntry(db, e.id);
  expect(listEntries(db)).toHaveLength(0);
  restoreEntry(db, e.id);
  expect(listEntries(db)).toHaveLength(1);
});

describe('listEntries filters', () => {
  beforeEach(() => {
    createEntry(db, 'u1', { ...base, occurredAt: new Date('2026-11-01T05:00:00Z'), note: 'Chai at stall' });
    createEntry(db, 'u1', { ...base, occurredAt: new Date('2026-11-15T05:00:00Z'), categoryId: fuel, paymentModeId: cash, amountRupees: 150000 });
    createEntry(db, 'u1', { ...base, occurredAt: new Date('2026-12-02T05:00:00Z'), type: 'income', amountRupees: 5000000, note: '50% bonus_x' });
  });

  test('newest first', () => {
    expect(listEntries(db).map((e) => e.occurredDate)).toEqual(['2026-12-02', '2026-11-15', '2026-11-01']);
  });
  test('date range inclusive', () => expect(listEntries(db, { from: '2026-11-01', to: '2026-11-15' })).toHaveLength(2));
  test('type', () => expect(listEntries(db, { type: 'income' })).toHaveLength(1));
  test('category', () => expect(listEntries(db, { categoryIds: [fuel] })).toHaveLength(1));
  test('payment mode', () => expect(listEntries(db, { paymentModeIds: [cash, 'nope'] })).toHaveLength(1));
  test('text case-insensitive', () => expect(listEntries(db, { text: 'CHAI' })).toHaveLength(1));
  test('text treats % and _ literally', () => {
    expect(listEntries(db, { text: '50%' })).toHaveLength(1);
    expect(listEntries(db, { text: '%' })).toHaveLength(1);
    expect(listEntries(db, { text: 'b_nus' })).toHaveLength(0);
  });
  test('amount range', () => expect(listEntries(db, { minRupees: 100000, maxRupees: 150000 })).toHaveLength(1));
  test('limit', () => expect(listEntries(db, {}, 2)).toHaveLength(2));
});

test('SQLite CHECK constraints reject bad rows that bypass the repo', () => {
  const now = new Date().toISOString();
  const raw = { id: 'x', userId: 'u1', createdAt: now, updatedAt: now, type: 'expense' as const, amountRupees: 0,
    occurredAt: now, occurredDate: '2026-11-28', categoryId: food, paymentModeId: upi };
  expect(() => db.insert(entries).values(raw).run()).toThrow(/CHECK/);
  expect(() => db.insert(entries).values({ ...raw, amountRupees: 1, note: 'x'.repeat(201) }).run()).toThrow(/CHECK/);
});

test('Calendar query: month + category + Cash / Online return only entries matching all three', () => {
  const add = (day: string, over: Partial<EntryInput> = {}) =>
    createEntry(db, 'u1', { ...base, occurredAt: new Date(`${day}T08:00:00Z`), categoryId: fuel, paymentModeId: cash, ...over }).id;
  const hits = [add('2026-11-30'), add('2026-11-01')];
  add('2026-10-31');
  add('2026-12-01');
  add('2026-11-10', { categoryId: food });
  add('2026-11-10', { paymentModeId: upi });
  const modes = [{ id: cash, pot: null, presetKey: 'cash' }, { id: upi, pot: null, presetKey: 'upi' }];
  const query = applyPot({ ...cardFilter({ type: 'expense', categoryIds: [fuel] }), from: '2026-11-01', to: '2026-11-30' }, 'cash', modes);
  expect(listEntries(db, query).map((e) => e.id)).toEqual(hits);
});

test('card query keeps income rows when a type is selected inside a category filter', () => {
  createEntry(db, 'u1', base);
  createEntry(db, 'u1', { ...base, type: 'income', amountRupees: 500 });
  const filter = { type: 'expense' as const, categoryIds: [food] };
  expect(listEntries(db, filter).map((e) => e.type)).toEqual(['expense']);
  expect(listEntries(db, cardFilter(filter)).map((e) => e.type).sort()).toEqual(['expense', 'income']);
});
