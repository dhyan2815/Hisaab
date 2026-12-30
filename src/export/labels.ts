import i18n, { type Language } from '../i18n';

export type ExportLabels = {
  lang: Language;
  header: string[];
  amount: string;
  expense: string;
  income: string;
  totalExpense: string;
  totalIncome: string;
  net: string;
  total: string;
  expenseByCategory: string;
  incomeByCategory: string;
  entries: (count: number) => string;
  filtered: (names: string) => string;
  spent: (percent: string) => string; // PDF header: "61% of income spent"
  continued: string; // PDF: a category that goes on on the next page
  madeBy: (name: string) => string; // PDF footer, English in every language
  sheetLedger: string;
  sheetSummary: string;
  pot: string; // #19 column header, only when cash/online tracking is on
  cash: string;
  online: string;
};

const COLS = ['date', 'category', 'note', 'paymentMode'];

/** Column headers and labels written into export files, in `lng`. The amount column always comes last (#54). */
export function exportLabels(lng: Language): ExportLabels {
  const t = i18n.getFixedT(lng, undefined, 'export');
  return {
    lang: lng,
    header: COLS.map((c) => t(`col.${c}`)),
    amount: t('col.amount'),
    expense: t('expense'),
    income: t('income'),
    totalExpense: t('totalExpense'),
    totalIncome: t('totalIncome'),
    net: t('net'),
    total: t('total'),
    expenseByCategory: t('expenseByCategory'),
    incomeByCategory: t('incomeByCategory'),
    entries: (count) => t('entries', { count }),
    filtered: (names) => t('filtered', { names }),
    spent: (percent) => t('spent', { percent }),
    continued: t('continued'),
    madeBy: (name) => t('madeBy', { name }),
    sheetLedger: t('sheetLedger'),
    sheetSummary: t('sheetSummary'),
    pot: t('col.pot'),
    cash: t('cash'),
    online: t('online'),
  };
}

export const EN_LABELS = exportLabels('en');
