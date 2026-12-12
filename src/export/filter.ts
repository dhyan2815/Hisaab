import type { Category, Entry } from '../db/schema';
import { presetName } from '../i18n';
import type { ExportLabels } from './labels';

type Filterable = Pick<Entry, 'type' | 'categoryId'>;

/** The categories that have entries, hidden and deleted ones included, per side in their usual order (#54). */
export function activeCategories(entries: Filterable[], categories: Category[]) {
  const used = new Set(entries.map((e) => e.categoryId));
  const side = (type: Entry['type']) => categories.filter((c) => c.type === type && used.has(c.id)).sort((a, b) => a.sortOrder - b.sortOrder);
  return { income: side('income'), expense: side('expense') };
}

/** Each side filters on its own: with nothing selected on a side, all of that side is kept. */
export function filterByCategories<T extends Filterable>(entries: T[], selected: ReadonlySet<string>): T[] {
  const narrowed = new Set(entries.filter((e) => selected.has(e.categoryId)).map((e) => e.type));
  return entries.filter((e) => !narrowed.has(e.type) || selected.has(e.categoryId));
}

/** "Filtered: Expense: Food, Fuel" so a partial file is not read as the full one; '' when nothing is left out. */
export function filterNote(entries: Filterable[], selected: ReadonlySet<string>, categories: Category[], L: ExportLabels): string {
  const kept = new Set(filterByCategories(entries, selected));
  const out = new Set(entries.filter((e) => !kept.has(e)).map((e) => e.type));
  const active = activeCategories(entries, categories);
  const parts = (['income', 'expense'] as const)
    .filter((type) => out.has(type))
    .map((type) => `${L[type]}: ${active[type].filter((c) => selected.has(c.id)).map((c) => presetName('category', c)).join(', ')}`);
  return parts.length ? L.filtered(parts.join(' · ')) : '';
}
