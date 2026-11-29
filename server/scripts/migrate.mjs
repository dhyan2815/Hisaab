// Applies schema.sql to an EMPTY database, or one migration file to the live one. Usage (from server/):
//   node --env-file=<path to pulled env> scripts/migrate.mjs [migrations/NNN_name.sql]
import { Pool } from '@neondatabase/serverless';
import { readFileSync } from 'node:fs';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
const pool = new Pool({ connectionString: url });
const file = process.argv[2] ?? 'schema.sql';
const sql = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
try {
  await pool.query('begin');
  await pool.query(sql); // simple protocol: multi-statement script in one round trip
  await pool.query('commit');
  console.log(`${file} applied`);
} catch (e) {
  await pool.query('rollback').catch(() => {});
  throw e;
} finally {
  await pool.end();
}
