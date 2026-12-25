import { and, count, eq } from 'drizzle-orm';
import { categories, paymentModes } from './schema';
import type { AppDb } from './types';
import { presetId } from '../lib/ids';

// Spec §3.2 / §3.3. Icons are MaterialCommunityIcons names (react-native-paper).
// Names are English fallbacks; the UI shows t(`category.<presetKey>`).
export const EXPENSE_PRESETS = [
  ['food', 'Food & Dining', 'silverware-fork-knife', '#E53935'],
  ['groceries', 'Groceries', 'cart', '#43A047'],
  ['fuel', 'Fuel', 'gas-station', '#FB8C00'],
  ['transport', 'Transport', 'bus', '#1E88E5'],
  ['rent', 'Rent', 'home', '#6D4C41'],
  ['bills', 'Bills & Utilities', 'lightbulb', '#FDD835'],
  ['recharge', 'Mobile/DTH Recharge', 'cellphone', '#00ACC1'],
  ['shopping', 'Shopping', 'shopping', '#D81B60'],
  ['health', 'Health', 'medical-bag', '#E91E63'],
  ['education', 'Education', 'school', '#3949AB'],
  ['entertainment', 'Entertainment', 'movie-open', '#8E24AA'],
  ['emi', 'EMI/Loan', 'bank', '#546E7A'],
  ['gifts', 'Gifts & Family', 'gift', '#F4511E'],
  ['personal_care', 'Personal Care', 'face-woman-shimmer', '#EC407A'],
  ['other_expense', 'Other', 'dots-horizontal', '#757575'],
] as const;

export const INCOME_PRESETS = [
  ['salary', 'Salary', 'briefcase', '#2E7D32'],
  ['business', 'Business', 'store', '#00897B'],
  ['freelance', 'Freelance', 'laptop', '#5E35B1'],
  ['interest', 'Interest', 'percent', '#0277BD'],
  ['gift_received', 'Gift Received', 'gift-open', '#C2185B'],
  ['refund', 'Refund', 'cash-refund', '#F9A825'],
  ['other_income', 'Other', 'dots-horizontal', '#757575'],
] as const;

export const MODE_PRESETS = [
  ['upi', 'UPI', 'qrcode'],
  ['cash', 'Cash', 'cash'],
  ['debit_card', 'Debit Card', 'credit-card-outline'],
  ['credit_card', 'Credit Card', 'credit-card'],
  ['net_banking', 'Net Banking', 'bank-transfer'],
] as const;

// Epoch timestamps: a preset edited on another device (pulled later) always wins LWW over a fresh seed.
const EPOCH = new Date(0).toISOString();

/** Every preset row is there (they are only ever soft-deleted), so a normal start skips the 27 ids and inserts. */
function seeded(db: AppDb, userId: string): boolean {
  const have = (t: typeof categories | typeof paymentModes) =>
    db.select({ c: count() }).from(t).where(and(eq(t.userId, userId), eq(t.isPreset, 1))).get()!.c;
  return have(categories) >= EXPENSE_PRESETS.length + INCOME_PRESETS.length && have(paymentModes) >= MODE_PRESETS.length;
}

/** Idempotent: deterministic ids + insert-or-ignore. */
export function seedPresets(db: AppDb, userId: string): void {
  if (seeded(db, userId)) return;
  const common = { userId, createdAt: EPOCH, updatedAt: EPOCH, isPreset: 1, dirty: 1 };
  const cats = [
    ...EXPENSE_PRESETS.map((p, i) => ({ p, type: 'expense' as const, i })),
    ...INCOME_PRESETS.map((p, i) => ({ p, type: 'income' as const, i })),
  ].map(({ p: [key, name, icon, color], type, i }) => ({
    ...common, id: presetId(userId, `cat:${key}`), presetKey: key, name, icon, color, type, sortOrder: i,
  }));
  const modes = MODE_PRESETS.map(([key, name, icon], i) => ({
    ...common, id: presetId(userId, `mode:${key}`), presetKey: key, name, icon, sortOrder: i,
    pot: key === 'cash' ? 'cash' as const : 'online' as const,
  }));
  db.transaction((tx) => {
    tx.insert(categories).values(cats).onConflictDoNothing().run();
    tx.insert(paymentModes).values(modes).onConflictDoNothing().run();
  });
}
