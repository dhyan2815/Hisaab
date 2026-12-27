import type { Category, Entry, PaymentMode } from '../db/schema';
import { potOf } from '../domain/pots';
import { presetName } from '../i18n';
import { formatISTDate } from '../lib/dates';
import { EN_LABELS, type ExportLabels } from './labels';

export type ExportRow = {
  date: string;
  income: boolean; // which side of the export it goes on (#54)
  category: string;
  icon: string; // the category's icon name (PDF)
  paymentMode: string;
  amount: string; // "320", no ₹
  note: string;
  pot?: string; // localized Cash / Online; present only with cash/online tracking on (#19)
};

export type ExportSummary = { expenseRupees: number; incomeRupees: number };

/** 320 → "320" */
const plainAmount = (rupees: number) => String(Math.round(rupees));

/**
 * Oldest first. Hidden (or deleted) categories/modes still export their names. With pots on (#19), each row
 * names its pot.
 */
export function buildExportRows(
  entries: Entry[], categories: Category[], modes: PaymentMode[], L: ExportLabels = EN_LABELS,
  opts: { pots?: boolean } = {},
): ExportRow[] {
  const catOf = new Map(categories.map((c) => [c.id, { name: presetName('category', c), icon: c.icon }]));
  const modeName = new Map(modes.map((m) => [m.id, presetName('paymentMode', m)]));
  const modePot = new Map(modes.map((m) => [m.id, potOf(m) === 'cash' ? L.cash : L.online]));
  return [...entries]
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.createdAt.localeCompare(b.createdAt))
    .map((e) => {
      const at = new Date(e.occurredAt);
      return {
        date: formatISTDate(at),
        income: e.type === 'income',
        category: catOf.get(e.categoryId)?.name ?? '',
        icon: catOf.get(e.categoryId)?.icon ?? '',
        paymentMode: modeName.get(e.paymentModeId) ?? '',
        amount: plainAmount(e.amountRupees),
        note: e.note ?? '',
        ...(opts.pots && { pot: modePot.get(e.paymentModeId) ?? L.online }),
      };
    });
}

export function summarize(entries: Pick<Entry, 'type' | 'amountRupees'>[]): ExportSummary {
  const s = { expenseRupees: 0, incomeRupees: 0 };
  for (const e of entries) s[e.type === 'income' ? 'incomeRupees' : 'expenseRupees'] += e.amountRupees;
  return s;
}

export const rowCells = (r: ExportRow) => [r.date, r.category, r.note, r.paymentMode, ...(r.pot !== undefined ? [r.pot] : []), r.amount];

/** Column headers for these rows: the Account column only when rows carry one. */
export const headerCells = (rows: ExportRow[], L: ExportLabels) => [...L.header, ...(rows.some((x) => x.pot !== undefined) ? [L.pot] : []), L.amount];

export const sides = (rows: ExportRow[]) => ({ income: rows.filter((r) => r.income), expense: rows.filter((r) => !r.income) });

export const sumRows = (rows: ExportRow[]) => rows.reduce((s, r) => s + Number(r.amount), 0);

/** The rows of each category, in their given order; the category with the largest total first. */
export function groupByCategory(rows: ExportRow[]): ExportRow[][] {
  const m = new Map<string, ExportRow[]>();
  for (const r of rows) {
    const g = m.get(r.category);
    if (g) g.push(r);
    else m.set(r.category, [r]);
  }
  return [...m.values()].sort((a, b) => sumRows(b) - sumRows(a));
}

/** [category, total] pairs, largest first. */
export const byCategory = (rows: ExportRow[]): [string, number][] => groupByCategory(rows).map((g) => [g[0].category, sumRows(g)]);

export type Cell = string | number;

/** The Excel Ledger grid: income left, spacer column, expense right. Amounts are numbers. */
export function ledgerGrid(rows: ExportRow[], L: ExportLabels) {
  const { income, expense } = sides(rows);
  const head = headerCells(rows, L);
  const width = head.length;
  const blank = (n: number): Cell[] => Array(n).fill('');
  const pair = (l: Cell[], r: Cell[]): Cell[] => [...l, '', ...r];
  const data = (r?: ExportRow): Cell[] => (r ? [...rowCells(r).slice(0, -1), Number(r.amount)] : blank(width));
  const labelled = (label: string, value: number): Cell[] => [label, ...blank(width - 2), value];
  return {
    width,
    title: pair([L.income.toUpperCase(), ...blank(width - 1)], [L.expense.toUpperCase(), ...blank(width - 1)]),
    head: pair(head, head),
    body: Array.from({ length: Math.max(income.length, expense.length) }, (_, i) => pair(data(income[i]), data(expense[i]))),
    totals: (incomeLabel: string, expenseLabel: string) => pair(labelled(incomeLabel, sumRows(income)), labelled(expenseLabel, sumRows(expense))),
    net: pair(labelled(L.net, sumRows(income) - sumRows(expense)), blank(width)),
    blank: blank(width * 2 + 1),
  };
}
