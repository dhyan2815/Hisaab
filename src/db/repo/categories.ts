import { and, asc, eq, isNull } from 'drizzle-orm';
import { categories, type Category, type EntryType } from '../schema';
import type { AppDb } from '../types';

export type { Category };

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
