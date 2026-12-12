import { categories } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import {
  createCategory, deleteCategory, listCategories, moveCategory, saveCategory, updateCategory,
} from '../../src/db/repo/categories';
import { createEntry, listEntries } from '../../src/db/repo/entries';
import {
  createPaymentMode, deletePaymentMode, listPaymentModes, movePaymentMode, updatePaymentMode,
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
  test('a deleted category is excluded from the list (#19)', () => {
    deleteCategory(db, food);
    expect(listCategories(db).some((c) => c.id === food)).toBe(false);
  });

  test('an entry pointing at a deleted category is still listed', () => {
    createEntry(db, 'u1', { type: 'expense', amountRupees: 100, occurredAt: new Date(), categoryId: food, paymentModeId: upi });
    deleteCategory(db, food);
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
    const after = listCategories(db, { type: 'expense' });
    expect(after.map((c) => c.id).slice(0, 2)).toEqual([before[1], before[0]]);
    expect(after.slice(0, 2).every((c) => c.dirty === 1)).toBe(true);
    expect(after.slice(2).every((c) => c.dirty === 0)).toBe(true);
    moveCategory(db, before[1], -1); // already first: no-op
    expect(listCategories(db, { type: 'expense' })[0].id).toBe(before[1]);
  });
});

describe('payment modes', () => {
  test('delete, rename preset keeps id, create, move', () => {
    const cash = listPaymentModes(db).find((m) => m.presetKey === 'cash')!.id;
    deletePaymentMode(db, cash);
    expect(listPaymentModes(db).some((m) => m.id === cash)).toBe(false);

    const m = updatePaymentMode(db, upi, { name: 'GPay' });
    expect(m.id).toBe(upi);
    expect(presetName('paymentMode', m)).toBe('GPay');

    const card = createPaymentMode(db, 'u1', { name: 'HDFC Credit Card', icon: 'credit-card' });
    const all = listPaymentModes(db);
    expect(all[all.length - 1].id).toBe(card.id);
    movePaymentMode(db, card.id, -1);
    const moved = listPaymentModes(db);
    expect(moved[moved.length - 2].id).toBe(card.id);
    expect(() => createPaymentMode(db, 'u1', { name: '', icon: 'cash' })).toThrow();
  });
});

describe('saveCategory (shared by Settings and the entry sheet)', () => {
  const draft = { name: 'Food & Dining', icon: 'cart', color: '#000000' };
  const get = (id: string) => listCategories(db).find((c) => c.id === id)!;

  test('creates a new one of the given type', () => {
    const row = saveCategory(db, 'u1', 'income', null, { ...draft, name: ' Rent received ' }, '');
    expect(get(row.id)).toMatchObject({ name: 'Rent received', type: 'income', icon: 'cart' });
  });

  test('an unchanged name keeps the translated preset name', () => {
    saveCategory(db, 'u1', 'expense', get(food), draft, 'Food & Dining');
    expect(get(food)).toMatchObject({ presetKey: 'food', icon: 'cart' });
  });

  test('a new name replaces it', () => {
    saveCategory(db, 'u1', 'expense', get(food), { ...draft, name: 'Nasta' }, 'Food & Dining');
    expect(get(food)).toMatchObject({ presetKey: null, name: 'Nasta' });
  });
});
