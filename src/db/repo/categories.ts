import { and, asc, count, eq, inArray, isNotNull, isNull, max } from 'drizzle-orm';
import { budgets, categories, entries, type Category, type EntryType } from '../schema';
import type { AppDb } from '../types';
import { nowIso } from '../now';
import { newId } from '../../lib/ids';
import { moveTo, reorder } from './order';

export type { Category };

export type CategoryInput = { name: string; type: EntryType; icon: string; color: string };

export function listCategories(db: AppDb, opts: { type?: EntryType; includeHidden?: boolean } = {}): Category[] {
  return db.select().from(categories)
    .where(and(
      isNull(categories.deletedAt),
      opts.type ? eq(categories.type, opts.type) : undefined,
      opts.includeHidden ? undefined : eq(categories.hidden, 0),
    ))
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
}

function clean(p: Partial<CategoryInput>) {
  if (p.name !== undefined && !p.name.trim()) throw new Error('name required');
  if (p.icon !== undefined && !p.icon) throw new Error('icon required');
  if (p.color !== undefined && !p.color) throw new Error('color required');
  return { ...p, ...(p.name !== undefined && { name: p.name.trim() }) };
}

export function createCategory(db: AppDb, userId: string, input: CategoryInput): Category {
  const row = clean(input);
  const last = db.select({ m: max(categories.sortOrder) }).from(categories).where(eq(categories.type, input.type)).get();
  const now = nowIso();
  return db.insert(categories).values({
    ...(row as CategoryInput), id: newId(), userId, createdAt: now, updatedAt: now, dirty: 1,
    sortOrder: (last?.m ?? -1) + 1, isPreset: 0, presetKey: null, hidden: 0,
  }).returning().get();
}

/** Rename drops presetKey so the typed name is shown instead of the translated preset name; the id never changes. */
export function updateCategory(db: AppDb, id: string, patch: Partial<Omit<CategoryInput, 'type'>>): Category {
  const row = db.update(categories)
    .set({ ...clean(patch), ...(patch.name !== undefined && { presetKey: null }), updatedAt: nowIso(), dirty: 1 })
    .where(eq(categories.id, id)).returning().get();
  if (!row) throw new Error(`category ${id} not found`);
  return row;
}

export function setCategoryHidden(db: AppDb, id: string, hidden: boolean): void {
  db.update(categories).set({ hidden: hidden ? 1 : 0, updatedAt: nowIso(), dirty: 1 }).where(eq(categories.id, id)).run();
}

/** Up (-1) / down (+1) within the category's own type. */
export function moveCategory(db: AppDb, id: string, dir: -1 | 1): void {
  const c = db.select().from(categories).where(eq(categories.id, id)).get();
  if (!c) return;
  const changes = reorder(listCategories(db, { type: c.type, includeHidden: true }), id, dir);
  const now = nowIso();
  db.transaction((tx) => {
    for (const r of changes) tx.update(categories).set({ sortOrder: r.sortOrder, updatedAt: now, dirty: 1 }).where(eq(categories.id, r.id)).run();
  });
}

/** Presets that are permanent fallbacks: every type always has a category (#19). */
export const OTHER_KEYS = ['other_expense', 'other_income'] as const;

/**
 * Soft-deletes a category and, in the same transaction, its budget: nothing new can be logged against it,
 * so no alert may fire. Old entries keep it (and its name/icon) through reads that include deleted rows.
 * Returns the removed budget ids so Undo can bring them back.
 */
export function deleteCategory(db: AppDb, id: string): { budgetIds: string[] } {
  const c = db.select().from(categories).where(eq(categories.id, id)).get();
  if (!c) throw new Error(`category ${id} not found`);
  if ((OTHER_KEYS as readonly string[]).includes(c.presetKey ?? '')) throw new Error("Other can't be deleted");
  const now = nowIso();
  return db.transaction((tx) => {
    const ids = tx.select({ id: budgets.id }).from(budgets)
      .where(and(eq(budgets.categoryId, id), isNull(budgets.deletedAt))).all().map((b) => b.id);
    if (ids.length) tx.update(budgets).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(inArray(budgets.id, ids)).run();
    tx.update(categories).set({ deletedAt: now, updatedAt: now, dirty: 1 }).where(eq(categories.id, id)).run();
    return { budgetIds: ids };
  });
}

export function restoreCategory(db: AppDb, id: string, budgetIds: string[] = []): void {
  const now = nowIso();
  db.transaction((tx) => {
    tx.update(categories).set({ deletedAt: null, updatedAt: now, dirty: 1 }).where(eq(categories.id, id)).run();
    if (budgetIds.length) tx.update(budgets).set({ deletedAt: null, updatedAt: now, dirty: 1 }).where(inArray(budgets.id, budgetIds)).run();
  });
}

/** Un-deletes preset categories (original ids, last edits kept); custom ones stay deleted. Returns how many. */
export function restoreDefaultCategories(db: AppDb): number {
  return db.update(categories).set({ deletedAt: null, updatedAt: nowIso(), dirty: 1 })
    .where(and(eq(categories.isPreset, 1), isNotNull(categories.deletedAt))).returning({ id: categories.id }).all().length;
}

/** Live entries and budgets that use a category or payment mode, for the delete confirmation. */
export function countUsage(db: AppDb, ref: { categoryId: string } | { paymentModeId: string }): { entries: number; budgets: number } {
  const byEntry = 'categoryId' in ref ? eq(entries.categoryId, ref.categoryId) : eq(entries.paymentModeId, ref.paymentModeId);
  const e = db.select({ c: count() }).from(entries).where(and(byEntry, isNull(entries.deletedAt))).get()!.c;
  const b = 'categoryId' in ref
    ? db.select({ c: count() }).from(budgets).where(and(eq(budgets.categoryId, ref.categoryId), isNull(budgets.deletedAt))).get()!.c
    : 0;
  return { entries: e, budgets: b };
}

/** Drag-and-drop within one type's live categories (sorted as shown). One transaction; only moved rows get dirty. */
export function reorderCategories(db: AppDb, type: EntryType, from: number, to: number): void {
  const changes = moveTo(listCategories(db, { type, includeHidden: true }), from, to);
  const now = nowIso();
  db.transaction((tx) => {
    for (const r of changes) tx.update(categories).set({ sortOrder: r.sortOrder, updatedAt: now, dirty: 1 }).where(eq(categories.id, r.id)).run();
  });
}
