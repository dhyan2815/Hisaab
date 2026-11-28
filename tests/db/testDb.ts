import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';
import * as schema from '../../src/db/schema';
import type { AppDb } from '../../src/db/types';

export function createTestDb(): AppDb {
  const db = drizzle(new Database(':memory:'), { schema, casing: 'snake_case' });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../drizzle') });
  return db;
}
