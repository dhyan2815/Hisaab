// Runs pglite (real Postgres, WASM) in its own process, started by pg.ts: plain Node ESM, outside jest's vm,
// which can't load pglite's dynamic imports. Messages: { id, exec } | { id, tx: Query[] }.
import { PGlite } from '@electric-sql/pglite';

const pg = new PGlite();
process.on('disconnect', () => process.exit()); // never outlive the test run

process.on('message', async ({ id, exec, tx }) => {
  try {
    let result;
    if (exec) result = await pg.exec(exec);
    else if (tx) {
      result = await pg.transaction(async (t) => {
        const out = [];
        for (const q of tx) out.push((await t.query(q.sql, q.params ?? [])).rows);
        return out;
      });
    }
    process.send({ id, result });
  } catch (e) {
    process.send({ id, error: String(e?.message ?? e) });
  }
});
