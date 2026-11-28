import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import migrations from '../../drizzle/migrations';
import * as schema from './schema';
import type { AppDb } from './types';

/** App database (expo-sqlite). Change listener on so drizzle useLiveQuery re-renders. */
export function openDb() {
  return drizzle(openDatabaseSync('hisaab.db', { enableChangeListener: true }), { schema, casing: 'snake_case' });
}

export async function migrateDb(db: ReturnType<typeof openDb>): Promise<void> {
  await migrate(db, migrations);
}

// Compile-time check: the expo db is usable wherever repos expect AppDb.
export const asAppDb = (db: ReturnType<typeof openDb>): AppDb => db;
