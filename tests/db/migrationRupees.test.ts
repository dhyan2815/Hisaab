import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import * as schema from '../../src/db/schema';
import { entries, settings } from '../../src/db/schema';
import type { AppDb } from '../../src/db/types';

const SRC = path.join(__dirname, '../../drizzle');
const TS = '2026-11-01T00:00:00.000Z';

test('0007: paise become whole rupees (half up, never below ₹1), columns renamed, rows not dirtied', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'hisaab-mig-'));
  cpSync(SRC, dir, { recursive: true });
  const journalPath = path.join(dir, 'meta/_journal.json');
  const full = readFileSync(journalPath, 'utf8');
  const j = JSON.parse(full);
  const idx = j.entries.findIndex((e: { tag: string }) => e.tag.endsWith('whole_rupees'));
  expect(idx).toBeGreaterThan(0);
  writeFileSync(journalPath, JSON.stringify({ ...j, entries: j.entries.slice(0, idx) }));
  const db = drizzle(new Database(':memory:'), { schema, casing: 'snake_case' }) as unknown as AppDb;
  migrate(db as never, { migrationsFolder: dir });

  const add = (id: string, paise: number) => db.run(sql`insert into entries
    (id, user_id, created_at, updated_at, dirty, type, amount_paise, occurred_at, occurred_date, category_id, payment_mode_id)
    values (${id}, 'u1', ${TS}, ${TS}, 0, 'expense', ${paise}, ${TS}, '2026-11-01', 'c', 'm')`);
  add('a', 45600); // ₹456.00 → 456
  add('b', 1250); // ₹12.50 → 13
  add('c', 1249); // ₹12.49 → 12
  add('d', 49); // ₹0.49 → 1, never 0
  db.run(sql`insert into settings (id, user_id, created_at, updated_at, dirty, opening_balance_paise, cash_opening_paise, online_opening_paise)
    values ('s', 'u1', ${TS}, ${TS}, 0, -5050, 270000, null)`);

  writeFileSync(journalPath, full);
  migrate(db as never, { migrationsFolder: dir });
  const got = Object.fromEntries(db.select().from(entries).all().map((e) => [e.id, [e.amountRupees, e.dirty]]));
  expect(got).toEqual({ a: [456, 0], b: [13, 0], c: [12, 0], d: [1, 0] });
  const s = db.select().from(settings).get()!;
  expect([s.openingBalanceRupees, s.cashOpeningRupees, s.onlineOpeningRupees]).toEqual([-51, 2700, null]);
});
