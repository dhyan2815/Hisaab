import { seedPresets } from '../../src/db/seed';
import { listCategories } from '../../src/db/repo/categories';
import { listPaymentModes } from '../../src/db/repo/paymentModes';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

test('seedPresets is idempotent', () => {
  const db = createTestDb();
  seedPresets(db, 'u1');
  seedPresets(db, 'u1');
  expect(listCategories(db, { type: 'expense' })).toHaveLength(15);
  expect(listCategories(db, { type: 'income' })).toHaveLength(7);
  expect(listPaymentModes(db)).toHaveLength(5);
});

test('preset ids are deterministic and sorted by sortOrder', () => {
  const db = createTestDb();
  seedPresets(db, 'u1');
  const cats = listCategories(db, { type: 'expense' });
  expect(cats[0].id).toBe(presetId('u1', 'cat:food'));
  expect(cats[0].presetKey).toBe('food');
  expect(cats.map((c) => c.sortOrder)).toEqual([...cats.map((c) => c.sortOrder)].sort((a, b) => a - b));
  expect(listPaymentModes(db)[0].id).toBe(presetId('u1', 'mode:upi'));
});
