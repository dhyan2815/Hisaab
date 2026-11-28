import { categories } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import {
  createCategory, listCategories, moveCategory, setCategoryHidden, updateCategory,
} from '../../src/db/repo/categories';
import { createEntry, listEntries } from '../../src/db/repo/entries';
import {
  createPaymentMode, listPaymentModes, movePaymentMode, setPaymentModeHidden, updatePaymentMode,
} from '../../src/db/repo/paymentModes';
import { presetName } from '../../src/i18n';
import { presetId } from '../../src/lib/ids';
import { createTestDb } from './testDb';

const food = presetId('u1', 'cat:food');
const upi = presetId('u1', 'mode:upi');

let db: ReturnType<typeof createTestDb>;
beforeEach(() => {
  db = createTestDb();
  seedPresets(db, 'u1');
  db.update(categories).set({ dirty: 0 }).run(); // as if already synced
});

describe('categories', () => {
  test('a hidden category is excluded by default, included with includeHidden', () => {
    setCategoryHidden(db, food, true);
    expect(listCategories(db).some((c) => c.id === food)).toBe(false);
    expect(listCategories(db, { includeHidden: true }).find((c) => c.id === food)).toMatchObject({ hidden: 1, dirty: 1 });
    setCategoryHidden(db, food, false);
    expect(listCategories(db).some((c) => c.id === food)).toBe(true);
  });

  test('an entry pointing at a hidden category is still listed', () => {
    createEntry(db, 'u1', { type: 'expense', amountPaise: 100, occurredAt: new Date(), categoryId: food, paymentModeId: upi });
    setCategoryHidden(db, food, true);
    expect(listEntries(db)).toHaveLength(1);
  });

  test('renaming a preset keeps its id and shows the new name', () => {
    const c = updateCategory(db, food, { name: 'Khana' });
    expect(c.id).toBe(food);
    expect(c.isPreset).toBe(1);
    expect(presetName('category', c)).toBe('Khana');
    expect(c.dirty).toBe(1);
  });

  test('recolouring a preset keeps its translated name', () => {
    const c = updateCategory(db, food, { color: '#000000' });
    expect(c.presetKey).toBe('food');
  });

  test('create appends to the end of its type, validates input', () => {
    const c = createCategory(db, 'u1', { name: ' Pets ', type: 'expense', icon: 'paw', color: '#795548' });
    expect(c).toMatchObject({ name: 'Pets', isPreset: 0, presetKey: null, dirty: 1, userId: 'u1' });
    const expense = listCategories(db, { type: 'expense' });
    expect(expense[expense.length - 1].id).toBe(c.id);
    expect(() => createCategory(db, 'u1', { name: '  ', type: 'expense', icon: 'paw', color: '#795548' })).toThrow();
    expect(() => updateCategory(db, c.id, { name: '' })).toThrow();
  });

  test('move up swaps with the neighbour of the same type; both rows dirty', () => {
    const before = listCategories(db, { type: 'expense' }).map((c) => c.id);
    moveCategory(db, before[1], -1);
    const after = listCategories(db, { type: 'expense', includeHidden: true });
    expect(after.map((c) => c.id).slice(0, 2)).toEqual([before[1], before[0]]);
    expect(after.slice(0, 2).every((c) => c.dirty === 1)).toBe(true);
    expect(after.slice(2).every((c) => c.dirty === 0)).toBe(true);
    moveCategory(db, before[1], -1); // already first: no-op
    expect(listCategories(db, { type: 'expense' })[0].id).toBe(before[1]);
  });
});

describe('payment modes', () => {
  test('hide, rename preset keeps id, create, move', () => {
    setPaymentModeHidden(db, upi, true);
    expect(listPaymentModes(db).some((m) => m.id === upi)).toBe(false);
    expect(listPaymentModes(db, { includeHidden: true }).some((m) => m.id === upi)).toBe(true);

    const m = updatePaymentMode(db, upi, { name: 'GPay' });
    expect(m.id).toBe(upi);
    expect(presetName('paymentMode', m)).toBe('GPay');

    const card = createPaymentMode(db, 'u1', { name: 'HDFC Credit Card', icon: 'credit-card' });
    const all = listPaymentModes(db, { includeHidden: true });
    expect(all[all.length - 1].id).toBe(card.id);
    movePaymentMode(db, card.id, -1);
    const moved = listPaymentModes(db, { includeHidden: true });
    expect(moved[moved.length - 2].id).toBe(card.id);
    expect(() => createPaymentMode(db, 'u1', { name: '', icon: 'cash' })).toThrow();
  });
});
