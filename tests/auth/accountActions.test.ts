import { count } from 'drizzle-orm';
import { deleteAllMyData, signOut, wipeLocal } from '../../src/auth/accountActions';
import { getProfile, saveProfile } from '../../src/db/repo/profile';
import { createEntry } from '../../src/db/repo/entries';
import { getSettings } from '../../src/db/repo/settings';
import { syncState } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { presetId } from '../../src/lib/ids';
import { SYNCED_TABLES, TABLES } from '../../src/sync/sync';
import { createTestDb } from '../db/testDb';

const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('wipeLocal', () => {
  it('empties every table including sync state and cancels notifications', async () => {
    const db = createTestDb();
    seedPresets(db, U);
    getSettings(db, U);
    createEntry(db, U, {
      type: 'expense', amountRupees: 100, occurredAt: new Date(), categoryId: presetId(U, 'cat:food'), paymentModeId: presetId(U, 'mode:upi'),
    });
    db.insert(syncState).values({ tableName: 'entries', lastPulledAt: '5' }).run();
    saveProfile(db, U, { name: 'Asha' });
    const cancel = jest.fn(async () => {});
    await wipeLocal(db, cancel);
    for (const name of SYNCED_TABLES) expect(db.select({ c: count() }).from(TABLES[name]).get()!.c).toBe(0);
    expect(db.select().from(syncState).all()).toEqual([]);
    expect(getProfile(db, U)).toBeUndefined();
    expect(cancel).toHaveBeenCalled();
  });
});

describe('deleteAllMyData', () => {
  const deps = (over: Partial<Parameters<typeof deleteAllMyData>[0]> = {}) => {
    const calls: string[] = [];
    return {
      calls,
      d: {
        isOnline: async () => true,
        deleteRemote: async () => void calls.push('remote'),
        wipeAndForget: async () => void calls.push('wipe'),
        ...over,
      },
    };
  };

  it('offline: refuses and touches nothing', async () => {
    const { d, calls } = deps({ isOnline: async () => false });
    expect(await deleteAllMyData(d)).toEqual({ ok: false, reason: 'offline' });
    expect(calls).toEqual([]);
  });

  it('server delete fails: keeps local data and identity', async () => {
    const { d, calls } = deps({ deleteRemote: async () => { throw new Error('500'); } });
    expect(await deleteAllMyData(d)).toEqual({ ok: false, reason: 'failed' });
    expect(calls).toEqual([]);
  });

  it('online: deletes on the server first, then wipes the device and forgets the identity', async () => {
    const { d, calls } = deps();
    expect(await deleteAllMyData(d)).toEqual({ ok: true });
    expect(calls).toEqual(['remote', 'wipe']);
  });
});

describe('signOut', () => {
  const run = async (over: { isOnline?: boolean; flushFails?: boolean; unsynced?: number; cancelFails?: boolean } = {}) => {
    const calls: string[] = [];
    const res = await signOut({
      isOnline: async () => over.isOnline ?? true,
      unsynced: () => over.unsynced ?? 0,
      flush: async () => { if (over.flushFails) throw new Error('500'); calls.push('flush'); },
      wipeAndForget: async () => void calls.push('wipe'),
      cancelToken: async () => { calls.push('cancel'); if (over.cancelFails) throw new Error('500'); },
    });
    return { res, calls };
  };
  it('backs up first, then wipes, then cancels the token', async () => {
    expect(await run()).toEqual({ res: { ok: true }, calls: ['flush', 'wipe', 'cancel'] });
  });
  it('a token that could not be cancelled does not fail the sign-out', async () => {
    expect(await run({ cancelFails: true })).toEqual({ res: { ok: true }, calls: ['flush', 'wipe', 'cancel'] });
  });
  it('offline with nothing unsynced: signs out without a backup', async () => {
    expect(await run({ isOnline: false, unsynced: 0 })).toEqual({ res: { ok: true }, calls: ['wipe'] });
  });
  it('offline with unsynced rows: blocked, names the count, nothing wiped', async () => {
    expect(await run({ isOnline: false, unsynced: 3 })).toEqual({
      res: { ok: false, reason: 'offline', unsynced: 3 },
      calls: [],
    });
  });
  it('a failed backup: nothing is wiped', async () => {
    expect(await run({ flushFails: true })).toEqual({ res: { ok: false, reason: 'failed' }, calls: [] });
  });
  it('rows still unsynced after the backup block the wipe', async () => {
    expect(await run({ unsynced: 2 })).toEqual({ res: { ok: false, reason: 'failed', unsynced: 2 }, calls: ['flush'] });
  });
});
