import type { Category, Entry, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTDate, formatISTTime } from '../lib/dates';

export type ExportRow = {
  date: string;
  time: string;
  type: 'Expense' | 'Income';
  category: string;
  paymentMode: string;
  amount: string; // "320.00", no ₹
  note: string;
};

export type ExportSummary = { expensePaise: number; incomePaise: number };

/** 32000 → "320.00" with integer math. */
const plainAmount = (paise: number) => `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;

/** Oldest first. Hidden (or deleted) categories/modes still export their names. */
export function buildExportRows(entries: Entry[], categories: Category[], modes: PaymentMode[]): ExportRow[] {
  const catName = new Map(categories.map((c) => [c.id, presetName('category', c)]));
  const modeName = new Map(modes.map((m) => [m.id, presetName('paymentMode', m)]));
  return [...entries]
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt))
    .map((e) => {
      const at = new Date(e.occurredAt);
      return {
        date: formatISTDate(at),
        time: formatISTTime(at),
        type: e.type === 'income' ? 'Income' : 'Expense',
        category: catName.get(e.categoryId) ?? '',
        paymentMode: modeName.get(e.paymentModeId) ?? '',
        amount: plainAmount(e.amountPaise),
        note: e.note ?? '',
      };
    });
}

export function summarize(entries: Pick<Entry, 'type' | 'amountPaise'>[]): ExportSummary {
  const s = { expensePaise: 0, incomePaise: 0 };
  for (const e of entries) s[e.type === 'income' ? 'incomePaise' : 'expensePaise'] += e.amountPaise;
  return s;
}

export const EXPORT_HEADER = ['Date', 'Time', 'Type', 'Category', 'Payment mode', 'Amount (INR)', 'Note'];
export const rowCells = (r: ExportRow) => [r.date, r.time, r.type, r.category, r.paymentMode, r.amount, r.note];
