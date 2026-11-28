// Runs pglite (real Postgres, WASM) in a worker thread: plain Node ESM, outside jest's vm,
// which can't load pglite's dynamic imports. Messages: { id, exec } | { id, tx: Query[] } | { id, close }.
import { PGlite } from '@electric-sql/pglite';
import { parentPort } from 'node:worker_threads';

const pg = new PGlite();

parentPort.on('message', async ({ id, exec, tx, close }) => {
  try {
    let result;
    if (exec) result = await pg.exec(exec);
    else if (tx) {
      result = await pg.transaction(async (t) => {
        const out = [];
        for (const q of tx) out.push((await t.query(q.sql, q.params ?? [])).rows);
        return out;
      });
    } else if (close) {
      await pg.close();
      result = null;
    }
    parentPort.postMessage({ id, result });
  } catch (e) {
    parentPort.postMessage({ id, error: String(e?.message ?? e) });
  }
});
