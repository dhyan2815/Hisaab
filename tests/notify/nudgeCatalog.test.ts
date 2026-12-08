import { wipeLocal } from '../../src/auth/accountActions';
import { nudgeCache, nudgeLog } from '../../src/db/schema';
import { readCatalog, refreshCatalog } from '../../src/notify/behavior/catalog';
import { createTestDb } from '../db/testDb';
import real from '../../server/nudges.json';

const reply = (body: unknown, ok = true) => jest.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;

test('a valid response is cached and read back', async () => {
  const db = createTestDb();
  expect(readCatalog(db)).toBeNull();
  const f = reply(real);
  await refreshCatalog(db, 'https://api.test', f);
  expect(f).toHaveBeenCalledWith('https://api.test/api/nudges');
  expect(readCatalog(db)?.en.general).toEqual(real.en.general);
});

test.each([
  ['network error', jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch],
  ['non-200', reply(real, false)],
  ['HTML body', jest.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError('<'); } }) as unknown as typeof fetch],
  ['missing language', reply({ version: 1, en: real.en })],
  ['empty category', reply({ ...real, gu: { ...real.gu, general: [] } })],
  ['non-string line', reply({ ...real, en: { ...real.en, noLog: [1] } })],
])('%s keeps the previous cache', async (_name, f) => {
  const db = createTestDb();
  await refreshCatalog(db, 'https://api.test', reply(real));
  await expect(refreshCatalog(db, 'https://api.test', f)).resolves.toBeUndefined();
  expect(readCatalog(db)?.gu.general).toEqual(real.gu.general);
});

test('wipeLocal clears the nudge tables', async () => {
  const db = createTestDb();
  await refreshCatalog(db, 'https://api.test', reply(real));
  db.insert(nudgeLog).values({ id: '2026-12-08:0', istDate: '2026-12-08', slot: 0, fireAt: '2026-12-08T04:00:00.000Z', category: 'general', lineIndex: 0 }).run();
  await wipeLocal(db, async () => {});
  expect(db.select().from(nudgeLog).all()).toEqual([]);
  expect(db.select().from(nudgeCache).all()).toEqual([]);
});
