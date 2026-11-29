import { eq } from 'drizzle-orm';
import { deleteCategory, listCategories, reorderCategories } from '../../src/db/repo/categories';
import { moveTo } from '../../src/db/repo/order';
import { listPaymentModes, reorderPaymentModes } from '../../src/db/repo/paymentModes';
import { categories } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { createTestDb } from './testDb';

const r = (id: string, sortOrder: number) => ({ id, sortOrder });

describe('moveTo', () => {
  it('returns only the changed rows, renumbered', () => {
    expect(moveTo([r('a', 0), r('b', 1), r('c', 2), r('d', 3)], 0, 2)).toEqual([r('b', 0), r('c', 1), r('a', 2)]);
  });
  it('no move, no changes', () => {
    expect(moveTo([r('a', 0), r('b', 1)], 1, 1)).toEqual([]);
  });
  it('renumbers over gaps (Review Focus 2)', () => {
    expect(moveTo([r('a', 0), r('b', 5), r('c', 9)], 2, 0)).toEqual([r('c', 0), r('a', 1), r('b', 2)]);
  });
  it('out-of-range indexes are ignored', () => {
    expect(moveTo([r('a', 0), r('b', 1)], 0, 5)).toEqual([]);
  });
});

test('reorderCategories moves within one type, over live rows only', () => {
  const db = createTestDb();
  seedPresets(db, 'u1');
  const before = listCategories(db, { type: 'expense', includeHidden: true });
  deleteCategory(db, before[1].id);
  const gone = db.select().from(categories).where(eq(categories.id, before[1].id)).get()!;
  const incomeBefore = listCategories(db, { type: 'income', includeHidden: true });
  reorderCategories(db, 'expense', 0, 2); // live: [b0, b2, b3, …] → b0 moves after b3
  const after = listCategories(db, { type: 'expense', includeHidden: true });
  expect(after.map((c) => c.id).slice(0, 3)).toEqual([before[2].id, before[3].id, before[0].id]);
  expect(after.map((c) => c.sortOrder)).toEqual(after.map((_, i) => i));
  const goneAfter = db.select().from(categories).where(eq(categories.id, before[1].id)).get()!;
  expect(goneAfter.sortOrder).toBe(gone.sortOrder);
  expect(goneAfter.updatedAt).toBe(gone.updatedAt);
  expect(listCategories(db, { type: 'income', includeHidden: true })).toEqual(incomeBefore);
});

test('reorderPaymentModes', () => {
  const db = createTestDb();
  seedPresets(db, 'u1');
  const before = listPaymentModes(db, { includeHidden: true }).map((m) => m.id);
  reorderPaymentModes(db, 4, 0);
  expect(listPaymentModes(db, { includeHidden: true }).map((m) => m.id)).toEqual([before[4], ...before.slice(0, 4)]);
});
