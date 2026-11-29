import { listBudgets, removeBudget, upsertBudget } from '../../src/db/repo/budgets';
import { createTestDb } from './testDb';

let db: ReturnType<typeof createTestDb>;
beforeEach(() => { db = createTestDb(); });

test('one budget per scope: upsert updates, remove hides, re-add revives same id', () => {
  const a = upsertBudget(db, 'u1', null, 100000);
  const b = upsertBudget(db, 'u1', null, 200000);
  expect(b.id).toBe(a.id);
  expect(listBudgets(db)).toEqual([expect.objectContaining({ id: a.id, categoryId: null, limitRupees: 200000, dirty: 1 })]);
  upsertBudget(db, 'u1', 'food', 5000);
  expect(listBudgets(db)).toHaveLength(2);
  removeBudget(db, a.id);
  expect(listBudgets(db).map((x) => x.categoryId)).toEqual(['food']);
  expect(upsertBudget(db, 'u1', null, 300000)).toMatchObject({ id: a.id, deletedAt: null, limitRupees: 300000 });
});

test('limit must be a positive integer', () => {
  expect(() => upsertBudget(db, 'u1', null, 0)).toThrow();
  expect(() => upsertBudget(db, 'u1', null, 10.5)).toThrow();
});
