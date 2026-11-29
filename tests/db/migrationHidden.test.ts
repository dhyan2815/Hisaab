import Database from 'better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { budgetId } from '../../src/db/repo/budgets';
import { createCategory } from '../../src/db/repo/categories';
import * as schema from '../../src/db/schema';
import { budgets, categories, paymentModes } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import type { AppDb } from '../../src/db/types';
import { presetId } from '../../src/lib/ids';

const SRC = path.join(__dirname, '../../drizzle');
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const U = 'u1';

/** A database migrated to just before 0006_hidden_to_deleted, plus a function that applies the rest. */
function beforeHiddenMigration() {
  const dir = mkdtempSync(path.join(tmpdir(), 'hisaab-mig-'));
  cpSync(SRC, dir, { recursive: true });
  const journalPath = path.join(dir, 'meta/_journal.json');
  const full = readFileSync(journalPath, 'utf8');
  const j = JSON.parse(full);
  const idx = j.entries.findIndex((e: { tag: string }) => e.tag.endsWith('hidden_to_deleted'));
  expect(idx).toBeGreaterThan(0);
  writeFileSync(journalPath, JSON.stringify({ ...j, entries: j.entries.slice(0, idx) }));
  const db = drizzle(new Database(':memory:'), { schema, casing: 'snake_case' }) as unknown as AppDb;
  migrate(db as never, { migrationsFolder: dir });
  return { db, finish: () => { writeFileSync(journalPath, full); migrate(db as never, { migrationsFolder: dir }); } };
}

test('hidden categories and modes become deleted; Other is un-hidden; their budgets go too', () => {
  const { db, finish } = beforeHiddenMigration();
  seedPresets(db, U);
  const fuel = presetId(U, 'cat:fuel');
  const other = presetId(U, 'cat:other_expense');
  const pets = createCategory(db, U, { name: 'Pets', type: 'expense', icon: 'paw', color: '#000000' });
  // Raw SQL: before 0007 the column is still limit_paise, which the current repo can't write.
  const b = { id: budgetId(U, fuel) };
  db.run(sql`insert into budgets (id, user_id, category_id, limit_paise, created_at, updated_at, dirty)
    values (${b.id}, ${U}, ${fuel}, 500000, '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z', 1)`);
  db.update(categories).set({ hidden: 1, dirty: 0 }).where(eq(categories.id, fuel)).run();
  db.update(categories).set({ hidden: 1 }).where(eq(categories.id, other)).run();
  db.update(categories).set({ hidden: 1 }).where(eq(categories.id, pets.id)).run();
  db.update(paymentModes).set({ hidden: 1 }).where(eq(paymentModes.id, presetId(U, 'mode:upi'))).run();
  finish();
  const cat = (id: string) => db.select().from(categories).where(eq(categories.id, id)).get()!;
  for (const id of [fuel, pets.id]) {
    expect(cat(id).deletedAt).toMatch(ISO);
    expect(cat(id).updatedAt).toMatch(ISO);
    expect(cat(id).dirty).toBe(1);
  }
  expect(cat(other)).toMatchObject({ hidden: 0, deletedAt: null });
  expect(db.select().from(budgets).where(eq(budgets.id, b.id)).get()!.deletedAt).toMatch(ISO);
  expect(db.select().from(paymentModes).where(eq(paymentModes.id, presetId(U, 'mode:upi'))).get()!.deletedAt).toMatch(ISO);
  expect(cat(presetId(U, 'cat:food')).deletedAt).toBeNull();
});

test('a renamed hidden preset (could be Other) is shown again, not deleted', () => {
  const { db, finish } = beforeHiddenMigration();
  seedPresets(db, U);
  const other = presetId(U, 'cat:other_income');
  db.update(categories).set({ hidden: 1, presetKey: null, name: 'Misc' }).where(eq(categories.id, other)).run();
  finish();
  expect(db.select().from(categories).where(eq(categories.id, other)).get()).toMatchObject({ hidden: 0, deletedAt: null, name: 'Misc' });
});

test('with every payment mode hidden, none is deleted (at least one always remains)', () => {
  const { db, finish } = beforeHiddenMigration();
  seedPresets(db, U);
  db.update(paymentModes).set({ hidden: 1 }).run();
  finish();
  expect(db.select().from(paymentModes).all().filter((m) => m.deletedAt === null)).toHaveLength(5);
});
