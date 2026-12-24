import { createHash, timingSafeEqual } from 'node:crypto';

export type Query = { sql: string; params?: unknown[] };
/** Runs the queries in ONE transaction, returning each query's rows. */
export type Tx = (queries: Query[]) => Promise<Record<string, unknown>[][]>;

export class BadRequest extends Error {}

const SYNC = ['id', 'user_id', 'created_at', 'updated_at', 'deleted_at'];
/** Whitelisted columns per synced table (server_seq excluded: the trigger owns it). */
export const COLUMNS: Record<string, string[]> = {
  categories: [...SYNC, 'name', 'type', 'icon', 'color', 'sort_order', 'is_preset', 'preset_key', 'hidden'],
  payment_modes: [...SYNC, 'name', 'icon', 'sort_order', 'is_preset', 'preset_key', 'hidden', 'pot'],
  entries: [...SYNC, 'type', 'amount_rupees', 'occurred_at', 'occurred_date', 'category_id', 'payment_mode_id', 'note'],
  budgets: [...SYNC, 'category_id', 'limit_rupees'],
  budget_alerts_sent: [...SYNC, 'budget_id', 'month', 'threshold'],
  favorites: [...SYNC, 'label', 'type', 'amount_rupees', 'category_id', 'payment_mode_id', 'note', 'sort_order'],
  settings: [...SYNC, 'language', 'theme', 'balance_enabled', 'opening_balance_rupees', 'balance_start_date',
    'reminder_enabled', 'reminder_time', 'summary_enabled', 'onboarded', 'pots_enabled',
    'cash_opening_rupees', 'cash_start_date', 'online_opening_rupees', 'online_start_date', 'hidden_notes'],
};

/**
 * Columns added after v1. An older app pushes rows without them (jsonb_populate_recordset reads a missing key
 * as null), so an upsert keeps the stored value instead of wiping it. They're nullable for the same reason.
 */
export const KEEP_IF_MISSING: Record<string, string[]> = {
  payment_modes: ['pot'],
  settings: ['pots_enabled', 'cash_opening_rupees', 'cash_start_date', 'online_opening_rupees', 'online_start_date', 'hidden_notes'],
};

export const PAGE = 1000;
const MAX_PUSH = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Prefix that makes the rest of the transaction run as the RLS-bound role for this user. */
const asUser = (uid: string, queries: Query[]): Query[] => [
  { sql: "select set_config('app.user_id', $1, true)", params: [uid] },
  { sql: 'set local role hisaab_app' },
  ...queries,
];
export const run = async (tx: Tx, uid: string, queries: Query[]) => (await tx(asUser(uid, queries))).slice(2);

function columnsOf(table: string): string[] {
  if (!Object.hasOwn(COLUMNS, table)) throw new BadRequest(`unknown table ${table}`);
  return COLUMNS[table]; // identifiers below come only from this whitelist, never from input
}

/**
 * `Authorization: Bearer <userId>.<token>`. The first request for an id claims it (stores sha256(token));
 * later ones must present the same token. Returns the user id, or null when unauthorized.
 */
export async function authenticate(tx: Tx, header: string | null): Promise<string | null> {
  const m = /^Bearer ([0-9a-f-]{36})\.([0-9a-f]{64})$/i.exec(header ?? '');
  if (!m || !UUID.test(m[1])) return null;
  const uid = m[1].toLowerCase();
  const hash = sha256(m[2].toLowerCase());
  const [, rows] = await run(tx, uid, [
    { sql: 'insert into app_users (id, token_hash) values ($1, $2) on conflict (id) do nothing', params: [uid, hash] },
    { sql: 'select token_hash from app_users where id = $1', params: [uid] },
  ]);
  const stored = rows[0]?.token_hash as string | undefined;
  return stored && timingSafeEqual(Buffer.from(stored), Buffer.from(hash)) ? uid : null;
}

/** Upsert, last-write-wins on client updated_at. RLS rejects rows whose user_id isn't the caller. */
export async function pushRows(tx: Tx, uid: string, table: string, rows: unknown): Promise<void> {
  const cols = columnsOf(table);
  if (!Array.isArray(rows) || rows.length > MAX_PUSH || rows.some((r) => typeof r !== 'object' || r === null)) {
    throw new BadRequest(`rows must be an array of at most ${MAX_PUSH} objects`);
  }
  if (!rows.length) return;
  const list = cols.join(', ');
  const keep = KEEP_IF_MISSING[table] ?? [];
  const set = cols.filter((c) => c !== 'id')
    .map((c) => (keep.includes(c) ? `${c} = coalesce(excluded.${c}, ${table}.${c})` : `${c} = excluded.${c}`)).join(', ');
  await run(tx, uid, [
    // One push per user at a time: server_seq is taken at insert but seen at commit, so two overlapping pushes
    // could commit out of order and a pull between them would move the cursor past the later-committing row.
    { sql: 'select pg_advisory_xact_lock(hashtextextended($1, 0))', params: [uid] },
    {
      sql: `insert into ${table} (${list})
        select ${list} from jsonb_populate_recordset(null::${table}, $1::jsonb)
        on conflict (id) do update set ${set} where ${table}.updated_at < excluded.updated_at`,
      params: [JSON.stringify(rows)],
    },
  ]);
}

/** Select list for a table's whitelisted columns; bigint rupees come back as exact float8 numbers. */
export const selectList = (table: string) => columnsOf(table).map((c) => (c.endsWith('_rupees') ? `${c}::float8 as ${c}` : c)).join(', ');

function pullQuery(uid: string, table: string, since: string | null): Query {
  const list = selectList(table);
  if (since !== null && !/^\d{1,18}$/.test(since)) throw new BadRequest('bad cursor');
  return {
    sql: `select ${list}, server_seq::text as seq from ${table}
      where user_id = $1 and server_seq > $2::bigint order by server_seq limit ${PAGE}`,
    params: [uid, since ?? '0'],
  };
}
const page = (rows: Record<string, unknown>[], since: string | null) => ({
  rows: rows.map(({ seq: _, ...r }) => r),
  cursor: rows.length ? (rows[rows.length - 1].seq as string) : since,
});

/** Rows changed after `since` (a server_seq), oldest first, at most PAGE. cursor = last row's seq. */
export async function pullRows(tx: Tx, uid: string, table: string, since: string | null) {
  const [rows] = await run(tx, uid, [pullQuery(uid, table, since)]);
  return page(rows, since);
}

/** pullRows for every table at once, so a sync asks once instead of once per table. `since` holds a cursor per table. */
export async function pullAll(tx: Tx, uid: string, since: { get(table: string): string | null }) {
  const tables = Object.keys(COLUMNS);
  const results = await run(tx, uid, tables.map((t) => pullQuery(uid, t, since.get(t))));
  return Object.fromEntries(tables.map((t, i) => [t, page(results[i], since.get(t))]));
}

/** Deletes the caller; their rows go with it (on delete cascade). */
export async function deleteAccount(tx: Tx, uid: string): Promise<void> {
  await run(tx, uid, [{ sql: 'delete from app_users where id = $1', params: [uid] }]);
}
