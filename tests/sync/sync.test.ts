import { eq } from 'drizzle-orm';
import { createEntry, getEntry, softDeleteEntry, updateEntry, type EntryInput } from '../../src/db/repo/entries';
import { budgetAlertsSent, categories, entries } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import type { AppDb } from '../../src/db/types';
import { upsertBudget } from '../../src/db/repo/budgets';
import { getProfile, saveProfile } from '../../src/db/repo/profile';
import { listPaymentModes } from '../../src/db/repo/paymentModes';
import { getSettings, restoreSettings } from '../../src/db/repo/settings';
import { checkBudgetAlerts } from '../../src/notify/budgetAlerts';
import { presetId } from '../../src/lib/ids';
import {
  hasUnsyncedChanges, isFirstPull, makeRunner, PURGE_AFTER_MS, SYNCED_TABLES, syncOnce, type Remote, type SyncedTable,
} from '../../src/sync/sync';
import { httpRemote } from '../../src/sync/remote';
import { createTestDb } from '../db/testDb';

const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const food = presetId(U, 'cat:food');
const upi = presetId(U, 'mode:upi');
const input: EntryInput = { type: 'expense', amountRupees: 5000, occurredAt: new Date('2026-11-28T08:00:00Z'), categoryId: food, paymentModeId: upi };

type Row = Record<string, unknown>;
/** In-memory server: LWW upsert on updatedAt, monotonic seq as the pull cursor (like server/schema.sql). */
function fakeRemote() {
  let seq = 0;
  const tables = new Map<SyncedTable, Map<string, Row & { seq: number }>>();
  const t = (n: SyncedTable) => tables.get(n) ?? tables.set(n, new Map()).get(n)!;
  const remote: Remote & { tables: typeof tables; onPush?: (table: SyncedTable) => void; pushes: number } = {
    tables,
    pushes: 0,
    async push(table, rows) {
      remote.pushes++;
      for (const r of rows) {
        expect(r).not.toHaveProperty('dirty');
        const cur = t(table).get(r.id as string);
        if (!cur || (cur.updatedAt as string) < (r.updatedAt as string)) t(table).set(r.id as string, { ...r, seq: ++seq });
      }
      remote.onPush?.(table);
    },
    async pull(table, since) {
      const rows = [...t(table).values()].filter((r) => r.seq > Number(since ?? 0)).sort((a, b) => a.seq - b.seq);
      return { rows: rows.map(({ seq: _, ...r }) => r), cursor: rows.length ? String(rows[rows.length - 1].seq) : since };
    },
  };
  return remote;
}

const device = () => {
  const db = createTestDb();
  seedPresets(db, U);
  return db;
};
const dirtyOf = (db: AppDb, id: string) => db.select().from(entries).where(eq(entries.id, id)).get()?.dirty;

describe('syncOnce', () => {
  it('pushes an offline write and marks it clean', async () => {
    const db = device();
    const r = fakeRemote();
    const e = createEntry(db, U, input);
    const res = await syncOnce(db, r);
    expect(r.tables.get('entries')!.get(e.id)!.amountRupees).toBe(5000);
    expect(dirtyOf(db, e.id)).toBe(0);
    expect(res.pushed).toBeGreaterThan(0);
    expect(hasUnsyncedChanges(db)).toBe(0);
  });

  it('a row edited while its push is in flight stays dirty and pushes again (Review Focus 3)', async () => {
    const db = device();
    const r = fakeRemote();
    const e = createEntry(db, U, input);
    await new Promise((res) => setTimeout(res, 2)); // updatedAt must differ from the pushed snapshot
    r.onPush = (table) => {
      if (table === 'entries') {
        r.onPush = undefined;
        updateEntry(db, e.id, { amountRupees: 9900 });
      }
    };
    await syncOnce(db, r);
    expect(dirtyOf(db, e.id)).toBe(1);
    expect(getEntry(db, e.id)!.amountRupees).toBe(9900); // pull didn't clobber the newer local edit
    await syncOnce(db, r);
    expect(r.tables.get('entries')!.get(e.id)!.amountRupees).toBe(9900);
    expect(dirtyOf(db, e.id)).toBe(0);
  });

  it('a crash after push but before marking clean re-pushes without duplicating (Review Focus 3)', async () => {
    const db = device();
    const r = fakeRemote();
    const e = createEntry(db, U, input);
    r.onPush = (table) => {
      if (table === 'entries') throw new Error('crash after the server stored it');
    };
    await expect(syncOnce(db, r)).rejects.toThrow('crash');
    expect(dirtyOf(db, e.id)).toBe(1);
    r.onPush = undefined;
    await syncOnce(db, r);
    expect(r.tables.get('entries')!.size).toBe(1);
    expect(dirtyOf(db, e.id)).toBe(0);
  });

  it("device B pulls A's entry; a soft delete on A reaches B and is purged once old", async () => {
    const a = device();
    const b = device();
    const r = fakeRemote();
    const e = createEntry(a, U, input);
    await syncOnce(a, r);
    await syncOnce(b, r);
    expect(getEntry(b, e.id)!.amountRupees).toBe(5000);
    softDeleteEntry(a, e.id);
    await syncOnce(a, r);
    const now = Date.now();
    await syncOnce(b, r, new Date(now)); // just deleted: kept, so Undo can still restore it
    expect(getEntry(b, e.id)!.deletedAt).not.toBeNull();
    await syncOnce(b, r, new Date(now + PURGE_AFTER_MS + 1000));
    expect(getEntry(b, e.id)).toBeUndefined();
  });

  it('conflict: a dirty local row keeps its value when newer, takes the incoming one when older', async () => {
    const a = device();
    const b = device();
    const r = fakeRemote();
    const e = createEntry(a, U, input);
    await syncOnce(a, r);
    await syncOnce(b, r);
    // B edits later than A → B wins.
    a.update(entries).set({ amountRupees: 111, updatedAt: '2030-01-01T00:00:00.000Z', dirty: 1 }).where(eq(entries.id, e.id)).run();
    b.update(entries).set({ amountRupees: 222, updatedAt: '2030-01-02T00:00:00.000Z', dirty: 1 }).where(eq(entries.id, e.id)).run();
    await syncOnce(a, r);
    await syncOnce(b, r);
    expect(getEntry(b, e.id)!.amountRupees).toBe(222);
    await syncOnce(a, r);
    expect(getEntry(a, e.id)!.amountRupees).toBe(222);
    // Now B's dirty edit is OLDER than what A pushed → B takes A's value, and its stale push is a no-op.
    a.update(entries).set({ amountRupees: 333, updatedAt: '2030-01-04T00:00:00.000Z', dirty: 1 }).where(eq(entries.id, e.id)).run();
    await syncOnce(a, r);
    b.update(entries).set({ amountRupees: 444, updatedAt: '2030-01-03T00:00:00.000Z', dirty: 1 }).where(eq(entries.id, e.id)).run();
    await syncOnce(b, r);
    expect(getEntry(b, e.id)!.amountRupees).toBe(333);
    expect(dirtyOf(b, e.id)).toBe(0);
  });

  it('pulls by the remote cursor, not updatedAt', async () => {
    const a = device();
    const b = device();
    const r = fakeRemote();
    const e = createEntry(a, U, input);
    await syncOnce(a, r);
    await syncOnce(b, r);
    // Same old updatedAt, but a newer server seq (e.g. a server-side repair): still pulled.
    const row = r.tables.get('entries')!.get(e.id)!;
    r.tables.get('entries')!.set(e.id, { ...row, amountRupees: 777, seq: 10_000 });
    await syncOnce(b, r);
    expect(getEntry(b, e.id)!.amountRupees).toBe(777);
  });

  it('uses one pullAll with the stored cursors when the remote has it', async () => {
    const a = device();
    const b = device();
    const r = fakeRemote();
    const e = createEntry(a, U, input);
    await syncOnce(a, r);
    const asked: Record<string, string | null>[] = [];
    const batched: Remote = {
      push: r.push,
      pull: () => { throw new Error('one table at a time'); },
      async pullAll(since) {
        asked.push(since);
        return Object.fromEntries(await Promise.all(SYNCED_TABLES.map(async (t) => [t, await r.pull(t, since[t])])));
      },
    };
    await syncOnce(b, batched);
    expect(getEntry(b, e.id)!.amountRupees).toBe(5000);
    await syncOnce(b, batched);
    expect(asked[0].entries).toBeNull();
    expect(Number(asked[1].entries)).toBeGreaterThan(0);
  });

  it('new device: pull then seed creates no duplicate presets', async () => {
    const a = device();
    const r = fakeRemote();
    a.update(categories).set({ name: 'Khana', updatedAt: '2030-01-01T00:00:00.000Z', dirty: 1 }).where(eq(categories.id, food)).run();
    await syncOnce(a, r);
    const b = createTestDb();
    seedPresets(b, U); // fresh install seeds epoch presets first...
    await syncOnce(b, r); // ...whose push can't overwrite the rename, and whose pull takes it
    seedPresets(b, U);
    expect(b.select().from(categories).all()).toHaveLength(a.select().from(categories).all().length);
    expect(b.select().from(categories).where(eq(categories.id, food)).get()!.name).toBe('Khana');
    expect(r.tables.get('categories')!.get(food)!.name).toBe('Khana');
  });

  it('two devices crossing the same budget threshold share one alert row', async () => {
    const a = device();
    const b = device();
    const r = fakeRemote();
    upsertBudget(a, U, null, 10_000);
    await syncOnce(a, r);
    await syncOnce(b, r);
    const now = new Date('2026-11-28T10:00:00Z');
    for (const d of [a, b]) {
      createEntry(d, U, { ...input, amountRupees: 9000, occurredAt: now });
      await checkBudgetAlerts(d, U, now, async () => {});
    }
    await syncOnce(a, r);
    await syncOnce(b, r); // would hit the (budget, month, threshold) unique index with random ids
    expect(b.select().from(budgetAlertsSent).all()).toHaveLength(1);
  });
});

describe('restoreSettings after sign-in', () => {
  it('one syncOnce pushes no settings row, so the server copy is never overwritten', async () => {
    const db = createTestDb();
    const remote = fakeRemote();
    restoreSettings(db, U, { createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-20T00:00:00.000Z', deletedAt: null, language: 'gu', onboarded: 1 });
    await syncOnce(db, remote);
    expect(remote.tables.get('settings')?.size ?? 0).toBe(0);
    expect(getSettings(db, U)).toMatchObject({ language: 'gu', onboarded: 1, dirty: 0 });
  });
});

describe('isFirstPull', () => {
  it('true on an empty device, false after a sync, false with local entries and no cursor', async () => {
    const db = device();
    expect(isFirstPull(db)).toBe(true);
    await syncOnce(db, fakeRemote());
    expect(isFirstPull(db)).toBe(false);
    const offline = device();
    createEntry(offline, U, input);
    expect(isFirstPull(offline)).toBe(false);
  });
});

describe('makeRunner', () => {
  it('runs one at a time and queues at most one more run', async () => {
    let calls = 0;
    let release!: () => void;
    const run = makeRunner(() => {
      calls++;
      return new Promise<void>((res) => (release = res));
    });
    const first = run();
    run();
    run(); // collapses into the single queued run
    expect(calls).toBe(1);
    release();
    await first;
    await Promise.resolve();
    expect(calls).toBe(2);
    release();
  });
});

describe('profile (#16)', () => {
  it('a dirty profile goes up via pushProfile and turns clean; an edit made meanwhile stays dirty', async () => {
    const db = device();
    const sent: unknown[] = [];
    const remote: Remote = { ...fakeRemote(), pushProfile: async (p) => { sent.push(p); } };
    saveProfile(db, U, { name: 'Asha', email: 'asha@example.com' });
    expect(hasUnsyncedChanges(db)).toBeGreaterThan(0);
    await syncOnce(db, remote);
    expect(sent).toEqual([{ name: 'Asha', email: 'asha@example.com', phone: null }]);
    expect(getProfile(db, U)!.dirty).toBe(0);
    await syncOnce(db, remote);
    expect(sent).toHaveLength(1); // clean: not sent again

    remote.pushProfile = async (p) => { sent.push(p); saveProfile(db, U, { phone: '+919876543210' }); };
    saveProfile(db, U, { name: 'Asha P' });
    await syncOnce(db, remote);
    expect(getProfile(db, U)!.dirty).toBe(1);
  });

  it('a rate-limited push (429) fails the sync, keeps the row unsynced and sends it next time (#101)', async () => {
    const db = device();
    const e = createEntry(db, U, input);
    const limited = (async () => new Response('', { status: 429 })) as unknown as typeof fetch;
    await expect(syncOnce(db, httpRemote('https://api', { userId: U, token: 'f'.repeat(64) }, limited))).rejects.toThrow('429');
    expect(dirtyOf(db, e.id)).toBe(1);
    const r = fakeRemote();
    await syncOnce(db, r);
    expect(r.tables.get('entries')!.has(e.id)).toBe(true);
    expect(dirtyOf(db, e.id)).toBe(0);
  });

  it('a failed profile push leaves it dirty and fails the sync', async () => {
    const db = device();
    saveProfile(db, U, { name: 'Asha' });
    await expect(syncOnce(db, { ...fakeRemote(), pushProfile: async () => { throw new Error('500'); } })).rejects.toThrow();
    expect(getProfile(db, U)!.dirty).toBe(1);
  });
});

describe('rollout (#19)', () => {
  it('a pulled row with an unknown column inserts cleanly', async () => {
    const db = device();
    const r = fakeRemote();
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    r.tables.set('paymentModes', new Map([[id, {
      id, userId: U, createdAt: '2026-11-28T08:00:00.000Z', updatedAt: '2026-11-28T08:00:00.000Z', deletedAt: null,
      name: 'Wallet', icon: 'wallet', sortOrder: 9, isPreset: 0, presetKey: null, hidden: 0, pot: 'cash', futureCol: 'x', seq: 1,
    }]]));
    await syncOnce(db, r);
    expect(listPaymentModes(db).find((m) => m.id === id)).toMatchObject({ name: 'Wallet', pot: 'cash', dirty: 0 });
  });

  it('a pulled settings row with pots_enabled null (old client) inserts and reads as off', async () => {
    const db = createTestDb();
    const r = fakeRemote();
    const id = presetId(U, 'settings');
    r.tables.set('settings', new Map([[id, {
      id, userId: U, createdAt: '2026-11-28T08:00:00.000Z', updatedAt: '2026-11-28T08:00:00.000Z', deletedAt: null,
      language: 'gu', theme: 'system', balanceEnabled: 0, openingBalanceRupees: 0, balanceStartDate: null,
      reminderEnabled: 1, reminderTime: '21:30', summaryEnabled: 1, onboarded: 1, potsEnabled: null, seq: 1,
    }]]));
    await syncOnce(db, r);
    const s = getSettings(db, U);
    expect(s.language).toBe('gu');
    expect(!!s.potsEnabled).toBe(false);
  });
});


it('a long pull lands in full, in pieces, with a repeated row applied once at its newest', async () => {
  const db = device();
  const at = '2026-11-28T08:00:00.000Z';
  const row = (i: number, amountRupees = 10): Row => ({
    id: `e${i}`, userId: U, createdAt: at, updatedAt: at, deletedAt: null, type: 'expense', amountRupees, occurredAt: at, occurredDate: '2026-11-28',
    categoryId: food, paymentModeId: upi, note: null,
  });
  const rows = [...Array.from({ length: 450 }, (_, i) => row(i)), { ...row(3, 77), updatedAt: '2026-11-28T09:00:00.000Z' }, row(500), { ...row(500, 88), updatedAt: '2026-11-28T09:00:00.000Z' }];
  await syncOnce(db, { push: async () => {}, pull: async (t) => (t === 'entries' ? { rows, cursor: '9' } : { rows: [], cursor: null }) });
  expect(db.select().from(entries).all()).toHaveLength(451);
  expect(getEntry(db, 'e3')!.amountRupees).toBe(77);
  expect(getEntry(db, 'e500')!.amountRupees).toBe(88);
  expect(isFirstPull(db)).toBe(false);
});
