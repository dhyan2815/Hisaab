import type { Category, Entry, PaymentMode } from '../../src/db/schema';
import type { ExportRow } from '../../src/export/rows';

const sync = { userId: 'u', createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', deletedAt: null, dirty: 0 };

export const cat = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  ...sync, id, name, type: 'expense', icon: 'x', color: '#000', sortOrder: 0, isPreset: 0, presetKey: null, hidden: 0, ...extra,
});
export const mode = (id: string, name: string, extra: Partial<PaymentMode> = {}): PaymentMode => ({
  ...sync, id, name, icon: 'x', sortOrder: 0, isPreset: 0, presetKey: null, hidden: 0, pot: null, ...extra,
});
export const entry = (id: string, occurredAt: string, extra: Partial<Entry> = {}): Entry => ({
  ...sync, id, type: 'expense', amountRupees: 320, occurredAt, occurredDate: occurredAt.slice(0, 10),
  categoryId: 'c1', paymentModeId: 'm1', note: null, ...extra,
});

export const row: ExportRow = {
  date: '28 Nov 2026', income: false, category: 'Food', icon: 'silverware-fork-knife', paymentMode: 'UPI', amount: '320', note: '',
};
export const salary: ExportRow = { ...row, income: true, category: 'Salary', icon: 'briefcase', amount: '1000' };
