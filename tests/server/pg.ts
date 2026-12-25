// Real Postgres (pglite) for the server tests, in a process of its own. It used to be a worker thread per test:
// starting and killing that many WebAssembly threads now and then crashed Node 24 itself
// ("Check failed: jit_page.has_value()"), which failed CI at random.
import { fork, type ChildProcess } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Query, Tx } from '../../server/lib/sync';

let child: ChildProcess;
let seq = 0;
const waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
const call = (msg: object): Promise<any> =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    child.send({ id, ...msg });
  });

/** Runs the queries as the server does: one transaction, as the owner until `set local role`. */
export const tx: Tx = (queries: Query[]) => call({ tx: queries });

/** One database per test file, emptied before each test. */
export function usePostgres() {
  beforeAll(async () => {
    child = fork(join(__dirname, 'pgProcess.mjs'));
    child.on('message', (m: { id: number; result?: unknown; error?: string }) => {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? w?.reject(new Error(m.error)) : w?.resolve(m.result);
    });
    child.on('exit', (code, signal) => {
      for (const w of waiting.values()) w.reject(new Error(`Postgres process ended: ${signal ?? code}`));
      waiting.clear();
    });
    await call({ exec: readFileSync(join(__dirname, '../../server/schema.sql'), 'utf8') });
  }, 60000);
  // Every synced table hangs off app_users.
  beforeEach(() => call({ exec: 'truncate app_users, deleted_users cascade' }));
  afterAll(() => new Promise<void>((done) => {
    child.once('exit', () => done());
    child.kill();
  }));
}
