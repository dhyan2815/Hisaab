/**
 * @jest-environment node
 */
// One account, two phones: the app's own sync against the real routes and Postgres (#101).
import { GET as changes } from '../../server/api/changes';
import { GET as pull } from '../../server/api/pull';
import { POST as push } from '../../server/api/push';
import { signInWithGoogle } from '../../server/lib/account';
import { createEntry } from '../../src/db/repo/entries';
import { entries } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { httpRemote, SignedOut } from '../../src/sync/remote';
import { hasUnsyncedChanges, syncOnce } from '../../src/sync/sync';
import { createTestDb } from '../db/testDb';
import { tx, usePostgres } from './pg';

jest.mock('@neondatabase/serverless', () => ({
  neon: () => ({
    query: (sql: string, params: unknown[]) => ({ sql, params }),
    transaction: (queries: never[]) => jest.requireActual<typeof import('./pg')>('./pg').tx(queries),
  }),
}), { virtual: true });

usePostgres();
const ROUTES: Record<string, (r: Request) => Promise<Response>> = { '/api/changes': changes, '/api/pull': pull, '/api/push': push };
const api = ((url: string, init: RequestInit) => ROUTES[new URL(url).pathname](new Request(url, init))) as unknown as typeof fetch;

const signIn = () => signInWithGoogle(tx, { sub: 'g-1', email: 'asha@example.com', name: 'Asha' }, null);
const phone = async () => {
  const db = createTestDb();
  let id = await signIn();
  seedPresets(db, id.userId);
  return {
    db,
    sync: () => syncOnce(db, httpRemote('http://x', id, api)),
    signInAgain: async () => { id = await signIn(); },
    spend: (amountRupees: number) => createEntry(db, id.userId, {
      type: 'expense', amountRupees, occurredAt: new Date(), categoryId: presetId(id.userId, 'cat:food'), paymentModeId: presetId(id.userId, 'mode:upi'),
    }),
    amounts: () => db.select().from(entries).all().map((e) => e.amountRupees).sort((a, b) => a - b),
  };
};

test('phone B takes over with all the data; phone A is signed out and loses nothing', async () => {
  const a = await phone();
  a.spend(100);
  await a.sync();

  const b = await phone();
  await b.sync();
  expect(b.amounts()).toEqual([100]);

  // Nothing waiting on A: the refusal alone, so the app may wipe it.
  await expect(a.sync()).rejects.toBeInstanceOf(SignedOut);
  expect(hasUnsyncedChanges(a.db)).toBe(0);

  // Something waiting on A: kept, and saved by signing in again, which signs B out.
  a.spend(200);
  await expect(a.sync()).rejects.toBeInstanceOf(SignedOut);
  expect(hasUnsyncedChanges(a.db)).toBe(1);
  await a.signInAgain();
  await a.sync();
  expect(hasUnsyncedChanges(a.db)).toBe(0);
  await expect(b.sync()).rejects.toBeInstanceOf(SignedOut);

  await b.signInAgain();
  await b.sync();
  expect(b.amounts()).toEqual([100, 200]);
});
