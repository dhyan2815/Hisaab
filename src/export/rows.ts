import type { Category, Entry, PaymentMode, Transfer } from '../db/schema';
import { potOf } from '../domain/pots';
import { presetName } from '../i18n';
import { formatISTDate, formatISTTime } from '../lib/dates';
import { EN_LABELS, type ExportLabels } from './labels';

export type ExportRow = {
  date: string;
  time: string;
  type: string; // localized Expense / Income
  category: string;
  paymentMode: string;
  amount: string; // "320.00", no ₹
  note: string;
  pot?: string; // localized Cash / Online; present only with cash/online tracking on (#19)
};

export type ExportSummary = { expensePaise: number; incomePaise: number };

/** 32000 → "320.00" with integer math. */
const plainAmount = (paise: number) => `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;

/**
 * Oldest first. Hidden (or deleted) categories/modes still export their names. With pots on (#19), each row
 * names its pot and transfers between pots are rows of their own; they never count in the summary totals.
 */
export function buildExportRows(
  entries: Entry[], categories: Category[], modes: PaymentMode[], L: ExportLabels = EN_LABELS,
  opts: { pots?: boolean; transfers?: Transfer[] } = {},
): ExportRow[] {
  const catName = new Map(categories.map((c) => [c.id, presetName('category', c)]));
  const modeName = new Map(modes.map((m) => [m.id, presetName('paymentMode', m)]));
  const modePot = new Map(modes.map((m) => [m.id, potOf(m) === 'cash' ? L.cash : L.online]));
  const potName = (p: Transfer['fromPot']) => (p === 'cash' ? L.cash : L.online);
  const items: (Entry | Transfer)[] = [...entries, ...(opts.pots ? opts.transfers ?? [] : [])];
  return items
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt))
    .map((e) => {
      const at = new Date(e.occurredAt);
      if ('fromPot' in e) {
        return {
          date: formatISTDate(at), time: formatISTTime(at), type: L.transfer, category: '', paymentMode: '',
          amount: plainAmount(e.amountPaise), note: e.note ?? '', pot: `${potName(e.fromPot)} → ${potName(e.toPot)}`,
        };
      }
      return {
        date: formatISTDate(at),
        time: formatISTTime(at),
        type: e.type === 'income' ? L.income : L.expense,
        category: catName.get(e.categoryId) ?? '',
        paymentMode: modeName.get(e.paymentModeId) ?? '',
        amount: plainAmount(e.amountPaise),
        note: e.note ?? '',
        ...(opts.pots && { pot: modePot.get(e.paymentModeId) ?? L.online }),
      };
    });
}

export function summarize(entries: Pick<Entry, 'type' | 'amountPaise'>[]): ExportSummary {
  const s = { expensePaise: 0, incomePaise: 0 };
  for (const e of entries) s[e.type === 'income' ? 'incomePaise' : 'expensePaise'] += e.amountPaise;
  return s;
}

export const rowCells = (r: ExportRow) => [r.date, r.time, r.type, r.category, r.paymentMode, r.amount, r.note, ...(r.pot !== undefined ? [r.pot] : [])];

/** Column headers for these rows: the Pot column only when rows carry one. */
export const headerCells = (rows: ExportRow[], L: ExportLabels) => (rows.some((r) => r.pot !== undefined) ? [...L.header, L.pot] : L.header);
