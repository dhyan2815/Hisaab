// Applies schema.sql to an EMPTY database. Usage (from server/):
//   node --env-file=<path to pulled env> scripts/migrate.mjs
import { Pool } from '@neondatabase/serverless';
import { readFileSync } from 'node:fs';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
const pool = new Pool({ connectionString: url });
const sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
try {
  await pool.query('begin');
  await pool.query(sql); // simple protocol: multi-statement script in one round trip
  await pool.query('commit');
  console.log('schema applied');
} catch (e) {
  await pool.query('rollback').catch(() => {});
  throw e;
} finally {
  await pool.end();
}
