import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';

/** Sync SQLite db: expo-sqlite in the app, better-sqlite3 in tests. */
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
