import i18n, { type Language } from '../i18n';

export type ExportLabels = {
  lang: Language;
  header: string[];
  expense: string;
  income: string;
  totalExpense: string;
  totalIncome: string;
  net: string;
  sheetEntries: string;
  sheetSummary: string;
};

const COLS = ['date', 'time', 'type', 'category', 'paymentMode', 'amount', 'note'];

/** Column headers and labels written into export files, in `lng`. */
export function exportLabels(lng: Language): ExportLabels {
  const t = i18n.getFixedT(lng, undefined, 'export');
  return {
    lang: lng,
    header: COLS.map((c) => t(`col.${c}`)),
    expense: t('expense'),
    income: t('income'),
    totalExpense: t('totalExpense'),
    totalIncome: t('totalIncome'),
    net: t('net'),
    sheetEntries: t('sheetEntries'),
    sheetSummary: t('sheetSummary'),
  };
}

export const EN_LABELS = exportLabels('en');
