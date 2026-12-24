/**
 * @jest-environment node
 */
// Real Postgres (pglite, see pg.ts) running server/schema.sql: proves RLS, LWW upsert and the pull cursor.
import { authenticate, BadRequest, COLUMNS, deleteAccount, MAX_TEXT, pullAll, pullRows, pushRows, sha256, wasDeleted } from '../../server/lib/sync';
import { tx, usePostgres } from './pg';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const tokA = 'a'.repeat(64);
const tokB = 'b'.repeat(64);
const CAT = '33333333-3333-4333-8333-333333333333';
const MODE = '44444444-4444-4444-8444-444444444444';

usePostgres();
beforeEach(async () => {
  expect(await authenticate(tx, `Bearer ${A}.${tokA}`)).toBe(A);
  expect(await authenticate(tx, `Bearer ${B}.${tokB}`)).toBe(B);
});

const entry = (id: string, userId: string, updatedAt: string, amount = 5000) => ({
  id, user_id: userId, created_at: '2026-11-28T08:00:00.000Z', updated_at: updatedAt, deleted_at: null,
  type: 'expense', amount_rupees: amount, occurred_at: '2026-11-28T08:00:00.000Z', occurred_date: '2026-11-28',
  category_id: CAT, payment_mode_id: MODE, note: 'chai, "masala"',
});
const E1 = '55555555-5555-4555-8555-555555555555';

describe('authenticate', () => {
  it('claims a new id on first use, then requires the same token', async () => {
    expect(await authenticate(tx, `Bearer ${A}.${tokA}`)).toBe(A);
    expect(await authenticate(tx, `Bearer ${A}.${tokB}`)).toBeNull();
  });
  it('rejects malformed headers', async () => {
    for (const h of [null, '', 'Bearer x', `Bearer ${A}`, `Bearer ${A}.short`, `Basic ${A}.${tokA}`, `Bearer not-a-uuid.${tokA}`]) {
      expect(await authenticate(tx, h)).toBeNull();
    }
  });
});

describe('push / pull', () => {
  it('round-trips a row in snake_case without server_seq, numbers as numbers', async () => {
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')]);
    const { rows, cursor } = await pullRows(tx, A, 'entries', null);
    expect(rows).toEqual([entry(E1, A, '2026-11-28T08:00:00.000Z')]);
    expect(cursor).toMatch(/^\d+$/);
    expect(await pullRows(tx, A, 'entries', cursor)).toEqual({ rows: [], cursor });
  });

  it('is last-write-wins on updated_at: an older push does not overwrite', async () => {
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T09:00:00.000Z', 7000)]);
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z', 1000)]);
    expect((await pullRows(tx, A, 'entries', null)).rows[0].amount_rupees).toBe(7000);
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T10:00:00.000Z', 9000)]);
    expect((await pullRows(tx, A, 'entries', null)).rows[0].amount_rupees).toBe(9000);
  });

  it('moves an updated row past the cursor even when its updated_at is old', async () => {
    const E2 = '66666666-6666-4666-8666-666666666666';
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z'), entry(E2, A, '2026-11-28T08:00:00.000Z')]);
    const { cursor } = await pullRows(tx, A, 'entries', null);
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.001Z', 1234)]);
    const next = await pullRows(tx, A, 'entries', cursor);
    expect(next.rows.map((r) => r.id)).toEqual([E1]);
    expect(Number(next.cursor)).toBeGreaterThan(Number(cursor));
  });

  it('refuses oversized text before it reaches the database, and accepts text at the limit (#99)', async () => {
    const cat = (name: unknown) => ({
      id: CAT, user_id: A, created_at: '2026-11-28T08:00:00.000Z', updated_at: '2026-11-28T08:00:00.000Z', deleted_at: null,
      name, type: 'expense', icon: 'food', color: '#000000', sort_order: 0, is_preset: 0, preset_key: null, hidden: 0,
    });
    await expect(pushRows(tx, A, 'categories', [cat('x'.repeat(MAX_TEXT.name + 1))])).rejects.toThrow(BadRequest);
    await expect(pushRows(tx, A, 'categories', [cat({ big: 'x'.repeat(MAX_TEXT.name) })])).rejects.toThrow(BadRequest);
    expect((await pullRows(tx, A, 'categories', null)).rows).toEqual([]);
    await pushRows(tx, A, 'categories', [cat('ખ'.repeat(MAX_TEXT.name))]);
    expect((await pullRows(tx, A, 'categories', null)).rows).toHaveLength(1);
  });

  it('rejects unknown tables and non-array bodies', async () => {
    await expect(pushRows(tx, A, 'app_users', [])).rejects.toBeInstanceOf(BadRequest);
    await expect(pullRows(tx, A, 'pg_roles', null)).rejects.toBeInstanceOf(BadRequest);
    await expect(pushRows(tx, A, 'entries', 'x' as never)).rejects.toBeInstanceOf(BadRequest);
    await expect(pullRows(tx, A, 'entries', '1; drop table entries')).rejects.toBeInstanceOf(BadRequest);
  });

  it('enforces server checks (amount > 0, note <= 200, ISO timestamps)', async () => {
    await expect(pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z', 0)])).rejects.toThrow();
    await expect(pushRows(tx, A, 'entries', [{ ...entry(E1, A, '2026-11-28T08:00:00.000Z'), note: 'x'.repeat(201) }])).rejects.toThrow();
    await expect(pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28 08:00:00')])).rejects.toThrow();
  });
});

describe('pullAll', () => {
  const pull = (uid: string, query = '') => pullAll(tx, uid, new URLSearchParams(query));

  it('answers for every table what pullRows does, each from its own cursor', async () => {
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')]);
    const all = await pull(A);
    expect(Object.keys(all)).toEqual(Object.keys(COLUMNS));
    expect(all.entries).toEqual(await pullRows(tx, A, 'entries', null));
    expect(all.budgets).toEqual({ rows: [], cursor: null });
    expect((await pull(A, `entries=${all.entries.cursor}&budgets=7`))).toMatchObject({
      entries: { rows: [], cursor: all.entries.cursor }, budgets: { rows: [], cursor: '7' },
    });
  });
  it("never returns another user's rows, and rejects a bad cursor", async () => {
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')]);
    expect((await pull(B)).entries.rows).toEqual([]);
    await expect(pull(A, 'entries=1;drop')).rejects.toBeInstanceOf(BadRequest);
  });
});

describe('RLS', () => {
  beforeEach(() => pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')]));

  it("B cannot read A's rows", async () => {
    expect((await pullRows(tx, B, 'entries', null)).rows).toEqual([]);
  });
  it('B cannot insert a row owned by A', async () => {
    await expect(pushRows(tx, B, 'entries', [entry('77777777-7777-4777-8777-777777777777', A, '2026-11-28T08:00:00.000Z')])).rejects.toThrow();
  });
  it("B cannot overwrite A's row by reusing its id", async () => {
    await expect(pushRows(tx, B, 'entries', [entry(E1, B, '2026-11-29T08:00:00.000Z', 1)])).rejects.toThrow();
    expect((await pullRows(tx, A, 'entries', null)).rows[0].amount_rupees).toBe(5000);
  });
  it('without app.user_id the app role sees nothing', async () => {
    const [, rows] = await tx([{ sql: 'set local role hisaab_app' }, { sql: 'select * from entries' }]);
    expect(rows).toEqual([]);
  });
});

describe('deleteAccount', () => {
  it("removes the user and cascades their rows, leaving others' alone", async () => {
    await pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')]);
    await pushRows(tx, B, 'entries', [entry('88888888-8888-4888-8888-888888888888', B, '2026-11-28T08:00:00.000Z')]);
    await deleteAccount(tx, A);
    const [left] = await tx([{ sql: 'select user_id from entries' }]); // as owner: sees every user
    expect(left.map((r) => r.user_id)).toEqual([B]);
  });

  it('never brings a deleted id back, whichever token asks (#99)', async () => {
    await deleteAccount(tx, A);
    expect(await authenticate(tx, `Bearer ${A}.${tokA}`)).toBeNull(); // a sync still in flight
    expect(await authenticate(tx, `Bearer ${A}.${tokB}`)).toBeNull(); // an older phone
    await expect(pushRows(tx, A, 'entries', [entry(E1, A, '2026-11-28T08:00:00.000Z')])).rejects.toThrow();
    const [users] = await tx([{ sql: 'select id from app_users' }]);
    expect(users.map((u) => u.id)).toEqual([B]);
    expect(await authenticate(tx, `Bearer ${B}.${tokB}`)).toBe(B);
  });

  it('keeps only a hash of the deleted id, and shows it to nobody else', async () => {
    await deleteAccount(tx, A);
    const [kept] = await tx([{ sql: 'select id_hash from deleted_users' }]);
    expect(kept).toEqual([{ id_hash: sha256(A) }]);
    expect(await wasDeleted(tx, `Bearer ${A}.${tokA}`)).toBe(true);
    expect(await wasDeleted(tx, `Bearer ${B}.${tokB}`)).toBe(false);
    expect(await wasDeleted(tx, null)).toBe(false);
  });
});

describe('columns added after v1 (#19)', () => {
  const mode = (updatedAt: string, extra: Record<string, unknown> = {}) => ({
    id: MODE, user_id: A, created_at: '2026-11-28T08:00:00.000Z', updated_at: updatedAt, deleted_at: null,
    name: 'Wallet', icon: 'wallet', sort_order: 0, is_preset: 0, preset_key: null, hidden: 0, ...extra,
  });
  const SET = '66666666-6666-4666-8666-666666666666';
  const settings = (updatedAt: string, extra: Record<string, unknown> = {}) => ({
    id: SET, user_id: A, created_at: '2026-11-28T08:00:00.000Z', updated_at: updatedAt, deleted_at: null,
    language: 'en', theme: 'system', balance_enabled: 0, opening_balance_rupees: 0, balance_start_date: null,
    reminder_enabled: 1, reminder_time: '21:30', summary_enabled: 1, onboarded: 1, ...extra,
  });

  it('an old-client push without pot keeps the stored pot', async () => {
    await pushRows(tx, A, 'payment_modes', [mode('2026-11-28T08:00:00.000Z', { pot: 'cash' })]);
    await pushRows(tx, A, 'payment_modes', [mode('2026-11-28T09:00:00.000Z', { name: 'Purse' })]);
    const [row] = (await pullRows(tx, A, 'payment_modes', null)).rows;
    expect(row).toMatchObject({ name: 'Purse', pot: 'cash' });
  });

  it('an old-client push without pots_enabled keeps it, and inserts without it', async () => {
    await pushRows(tx, A, 'settings', [settings('2026-11-28T08:00:00.000Z')]); // insert from an old client
    await pushRows(tx, A, 'settings', [settings('2026-11-28T09:00:00.000Z', { pots_enabled: 1 })]);
    await pushRows(tx, A, 'settings', [settings('2026-11-28T10:00:00.000Z', { theme: 'dark' })]);
    const [row] = (await pullRows(tx, A, 'settings', null)).rows;
    expect(row).toMatchObject({ theme: 'dark', pots_enabled: 1 });
  });
});

describe('pot openings (#19)', () => {
  const SET = '66666666-6666-4666-8666-666666666667';
  const settings = (updatedAt: string, extra: Record<string, unknown> = {}) => ({
    id: SET, user_id: A, created_at: '2026-11-28T08:00:00.000Z', updated_at: updatedAt, deleted_at: null,
    language: 'en', theme: 'system', balance_enabled: 1, opening_balance_rupees: 0, balance_start_date: null,
    reminder_enabled: 1, reminder_time: '21:30', summary_enabled: 1, onboarded: 1, ...extra,
  });

  it('an old-client settings push without pot openings keeps them', async () => {
    const open = { pots_enabled: 1, cash_opening_rupees: 325000, cash_start_date: '2026-11-15', online_opening_rupees: 4500000, online_start_date: '2026-11-01' };
    await pushRows(tx, A, 'settings', [settings('2026-11-28T08:00:00.000Z', open)]);
    await pushRows(tx, A, 'settings', [settings('2026-11-28T09:00:00.000Z', { theme: 'dark' })]);
    expect((await pullRows(tx, A, 'settings', null)).rows[0]).toMatchObject({ theme: 'dark', ...open });
  });
});
