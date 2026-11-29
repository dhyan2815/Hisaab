import { eq } from 'drizzle-orm';
import { listBudgets, upsertBudget } from '../../src/db/repo/budgets';
import {
  countUsage, createCategory, deleteCategory, listCategories, restoreCategory, restoreDefaultCategories, updateCategory,
} from '../../src/db/repo/categories';
import { createEntry, softDeleteEntry } from '../../src/db/repo/entries';
import {
  createPaymentMode, deletePaymentMode, listPaymentModes, restoreDefaultPaymentModes, restorePaymentMode,
} from '../../src/db/repo/paymentModes';
import { categories } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

const U = 'u1';
const fuel = presetId(U, 'cat:fuel');
const upi = presetId(U, 'mode:upi');
let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, U);
});
const getCat = (id: string) => db.select().from(categories).where(eq(categories.id, id)).get();

test('Other can never be deleted', () => {
  expect(() => deleteCategory(db, presetId(U, 'cat:other_expense'))).toThrow("Other can't be deleted");
  expect(() => deleteCategory(db, presetId(U, 'cat:other_income'))).toThrow("Other can't be deleted");
  expect(getCat(presetId(U, 'cat:other_expense'))!.deletedAt).toBeNull();
});

test('a renamed Other (presetKey dropped) still cannot be deleted', () => {
  const other = presetId(U, 'cat:other_expense');
  expect(updateCategory(db, other, { name: 'Misc' }).presetKey).toBeNull();
  expect(() => deleteCategory(db, other)).toThrow("Other can't be deleted");
});

test('deleting a category soft-deletes it and its budget; undo restores both', () => {
  const b = upsertBudget(db, U, fuel, 500000);
  const { budgetIds } = deleteCategory(db, fuel);
  expect(budgetIds).toEqual([b.id]);
  expect(getCat(fuel)).toMatchObject({ dirty: 1 });
  expect(getCat(fuel)!.deletedAt).not.toBeNull();
  expect(listCategories(db).map((c) => c.id)).not.toContain(fuel);
  expect(listBudgets(db)).toEqual([]);
  restoreCategory(db, fuel, budgetIds);
  expect(getCat(fuel)!.deletedAt).toBeNull();
  expect(listBudgets(db).map((x) => x.id)).toEqual([b.id]);
});

test('a deleted preset survives a re-seed', () => {
  deleteCategory(db, fuel);
  seedPresets(db, U);
  expect(listCategories(db).map((c) => c.id)).not.toContain(fuel);
});

test('restoreDefaultCategories brings presets back with their last edits, leaves custom deleted', () => {
  const custom = createCategory(db, U, { name: 'Pets', type: 'expense', icon: 'paw', color: '#000000' });
  updateCategory(db, fuel, { name: 'Petrol' });
  deleteCategory(db, fuel);
  deleteCategory(db, custom.id);
  expect(restoreDefaultCategories(db)).toBe(1);
  expect(getCat(fuel)).toMatchObject({ name: 'Petrol', deletedAt: null, dirty: 1 });
  expect(getCat(custom.id)!.deletedAt).not.toBeNull();
  expect(restoreDefaultCategories(db)).toBe(0);
});

test('the last payment mode cannot be deleted; restore works', () => {
  const ids = listPaymentModes(db).map((m) => m.id);
  for (const id of ids.slice(0, -1)) deletePaymentMode(db, id);
  expect(() => deletePaymentMode(db, ids[ids.length - 1])).toThrow();
  expect(listPaymentModes(db)).toHaveLength(1);
  restorePaymentMode(db, ids[0]);
  expect(listPaymentModes(db)).toHaveLength(2);
  expect(restoreDefaultPaymentModes(db)).toBe(3);
  const w = createPaymentMode(db, U, { name: 'Wallet', icon: 'wallet' });
  deletePaymentMode(db, w.id);
  expect(restoreDefaultPaymentModes(db)).toBe(0);
});

test('countUsage counts live entries and budgets only', () => {
  const at = new Date('2026-11-10T06:30:00Z');
  createEntry(db, U, { type: 'expense', amountRupees: 100, occurredAt: at, categoryId: fuel, paymentModeId: upi });
  createEntry(db, U, { type: 'expense', amountRupees: 100, occurredAt: at, categoryId: fuel, paymentModeId: upi });
  softDeleteEntry(db, createEntry(db, U, { type: 'expense', amountRupees: 100, occurredAt: at, categoryId: fuel, paymentModeId: upi }).id);
  upsertBudget(db, U, fuel, 500000);
  expect(countUsage(db, { categoryId: fuel })).toEqual({ entries: 2, budgets: 1 });
  expect(countUsage(db, { paymentModeId: upi })).toEqual({ entries: 2, budgets: 0 });
});
