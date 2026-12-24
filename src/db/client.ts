import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import migrations from '../../drizzle/migrations';
import * as schema from './schema';
import type { AppDb } from './types';

/** App database (expo-sqlite). Change listener on so drizzle useLiveQuery re-renders. */
export function openDb() {
  const sqlite = openDatabaseSync('hisaab.db', { enableChangeListener: true });
  // One disk flush per write instead of several, and reads never wait for a write. Still flushed on every commit, so a
  // saved entry survives a power cut. The browser preview's file system can't do it.
  if (Platform.OS !== 'web') sqlite.execSync('PRAGMA journal_mode = WAL');
  return drizzle(sqlite, { schema, casing: 'snake_case' });
}

export async function migrateDb(db: ReturnType<typeof openDb>): Promise<void> {
  await migrate(db, migrations);
}

// Compile-time check: the expo db is usable wherever repos expect AppDb.
export const asAppDb = (db: ReturnType<typeof openDb>): AppDb => db;
