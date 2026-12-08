import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Columns are camelCase in TS and snake_case in SQL (drizzle `casing: 'snake_case'`).
// Every synced table carries these. Timestamps are ISO-8601 UTC strings.
const syncCols = {
  id: text().primaryKey(),
  userId: text().notNull(),
  createdAt: text().notNull(),
  updatedAt: text().notNull(),
  deletedAt: text(),
  dirty: integer().notNull().default(1),
};

export const entries = sqliteTable(
  'entries',
  {
    ...syncCols,
    type: text({ enum: ['expense', 'income'] }).notNull(),
    amountRupees: integer().notNull(),
    occurredAt: text().notNull(),
    occurredDate: text().notNull(), // IST YYYY-MM-DD
    categoryId: text().notNull(),
    paymentModeId: text().notNull(),
    note: text(),
  },
  (t) => [
    index('entries_occurred_date_idx').on(t.occurredDate),
    check('entries_type_chk', sql`${t.type} in ('expense','income')`),
    check('entries_amount_chk', sql`${t.amountRupees} > 0`),
    check('entries_note_chk', sql`${t.note} is null or length(${t.note}) <= 200`),
  ],
);

/** Money moved between pots, e.g. an ATM withdrawal (online → cash). Never income or spending (#19). */
export const transfers = sqliteTable(
  'transfers',
  {
    ...syncCols,
    fromPot: text({ enum: ['cash', 'online'] }).notNull(),
    toPot: text({ enum: ['cash', 'online'] }).notNull(),
    amountRupees: integer().notNull(),
    occurredAt: text().notNull(),
    occurredDate: text().notNull(), // IST YYYY-MM-DD
    note: text(),
  },
  (t) => [
    index('transfers_occurred_date_idx').on(t.occurredDate),
    check('transfers_pots_chk', sql`${t.fromPot} in ('cash','online') and ${t.toPot} in ('cash','online') and ${t.fromPot} <> ${t.toPot}`),
    check('transfers_amount_chk', sql`${t.amountRupees} > 0`),
    check('transfers_note_chk', sql`${t.note} is null or length(${t.note}) <= 200`),
  ],
);

export const categories = sqliteTable(
  'categories',
  {
    ...syncCols,
    name: text().notNull(),
    type: text({ enum: ['expense', 'income'] }).notNull(),
    icon: text().notNull(),
    color: text().notNull(),
    sortOrder: integer().notNull().default(0),
    isPreset: integer().notNull().default(0),
    presetKey: text(), // i18n key suffix for presets: category.<presetKey>
    hidden: integer().notNull().default(0),
  },
  (t) => [check('categories_type_chk', sql`${t.type} in ('expense','income')`)],
);

export const paymentModes = sqliteTable('payment_modes', {
  ...syncCols,
  name: text().notNull(),
  icon: text().notNull(),
  sortOrder: integer().notNull().default(0),
  isPreset: integer().notNull().default(0),
  presetKey: text(), // i18n key suffix: paymentMode.<presetKey>
  hidden: integer().notNull().default(0),
  pot: text({ enum: ['cash', 'online'] }), // null = default by presetKey, see potOf (#19)
});

export const budgets = sqliteTable(
  'budgets',
  {
    ...syncCols,
    categoryId: text(), // null = overall
    limitRupees: integer().notNull(),
  },
  (t) => [check('budgets_limit_chk', sql`${t.limitRupees} > 0`)],
);

export const budgetAlertsSent = sqliteTable(
  'budget_alerts_sent',
  {
    ...syncCols,
    budgetId: text().notNull(),
    month: text().notNull(), // YYYY-MM
    threshold: integer().notNull(), // 80 | 100
  },
  (t) => [uniqueIndex('budget_alerts_sent_uq').on(t.budgetId, t.month, t.threshold)],
);

export const favorites = sqliteTable(
  'favorites',
  {
    ...syncCols,
    label: text().notNull(),
    type: text({ enum: ['expense', 'income'] }).notNull(),
    amountRupees: integer().notNull(),
    categoryId: text().notNull(),
    paymentModeId: text().notNull(),
    note: text(),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [
    check('favorites_amount_chk', sql`${t.amountRupees} > 0`),
    check('favorites_note_chk', sql`${t.note} is null or length(${t.note}) <= 200`),
  ],
);

export const settings = sqliteTable('settings', {
  ...syncCols,
  language: text({ enum: ['en', 'gu'] }).notNull().default('en'),
  theme: text({ enum: ['system', 'light', 'dark'] }).notNull().default('system'),
  balanceEnabled: integer().notNull().default(0),
  openingBalanceRupees: integer().notNull().default(0),
  balanceStartDate: text(),
  reminderEnabled: integer().notNull().default(1),
  reminderTime: text().notNull().default('21:30'),
  summaryEnabled: integer().notNull().default(1),
  onboarded: integer().notNull().default(0),
  potsEnabled: integer(), // #19 "Track cash and online separately"; null = off (synced from older app versions)
  // #19 per-pot opening balances, each from its own IST start date; null until set up.
  cashOpeningRupees: integer(),
  cashStartDate: text(),
  onlineOpeningRupees: integer(),
  onlineStartDate: text(),
  // Notes hidden from Recent in the Add sheet: JSON { "<lowercased note>": "<ISO hidden at>" }; null = none.
  hiddenNotes: text(),
});

/**
 * The signed-in user's profile (#16). Not a synced table: the server keeps it on app_users, so a dirty
 * row goes up via PATCH /api/profile and sign-in brings it back down. Saved values only; null = not yet.
 */
export const profile = sqliteTable('profile', {
  userId: text().primaryKey(),
  name: text(),
  email: text(),
  phone: text(), // E.164 +91XXXXXXXXXX
  updatedAt: text().notNull(),
  dirty: integer().notNull().default(1),
});

/** Local only: pull cursor per synced table. */
export const syncState = sqliteTable('sync_state', {
  tableName: text().primaryKey(),
  lastPulledAt: text(),
});

/** Local only (#41): one row per nudge slot. Rows whose fireAt has passed are the history. */
export const nudgeLog = sqliteTable('nudge_log', {
  id: text().primaryKey(), // <istDate>:<slot>
  istDate: text().notNull(),
  slot: integer().notNull(), // 0..3
  fireAt: text().notNull(),
  category: text({ enum: ['lowBalance', 'overspend', 'noLog', 'milestone', 'general'] }).notNull(),
  lineIndex: integer().notNull(),
  key: text(), // which milestone, so each fires once
});

/** Local only (#41): the last downloaded message catalog, in the single row id 1. */
export const nudgeCache = sqliteTable('nudge_cache', {
  id: integer().primaryKey(),
  body: text().notNull(),
});

export type Entry = typeof entries.$inferSelect;
export type Transfer = typeof transfers.$inferSelect;
export type Profile = typeof profile.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type PaymentMode = typeof paymentModes.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type Favorite = typeof favorites.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type EntryType = 'expense' | 'income';
