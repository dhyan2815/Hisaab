import i18n from '../../src/i18n';
import { buildMonthlySummary, nextSummaryTrigger, summaryTriggerFor } from '../../src/domain/summary';
import type { Category, Entry, PaymentMode } from '../../src/db/schema';

const cat = (id: string, name: string, presetKey: string | null = null) => ({ id, name, presetKey }) as Category;
const e = (type: 'expense' | 'income', amountRupees: number, categoryId: string) => ({ type, amountRupees, categoryId }) as Entry;
const cats = [cat('food', 'Food'), cat('fuel', 'Fuel'), cat('sal', 'Salary')];
const t = i18n.getFixedT('en');

test('en summary text, exactly', () => {
  const entries = [e('expense', 1_000_000, 'food'), e('expense', 820_000, 'fuel'), e('income', 2_500_000, 'sal')];
  expect(buildMonthlySummary('2026-11', entries, cats, t)).toEqual({
    title: expect.any(String),
    body: 'November: spent ₹18,20,000, earned ₹25,00,000, saved ₹6,80,000. Top: Food',
  });
});

test('"overspent" when spending beats income; preset names translated; no Top when no expenses', () => {
  const s = buildMonthlySummary('2026-12', [e('expense', 30_000, 'x'), e('income', 10_000, 'sal')], [cat('x', 'Food & Dining', 'food')], t);
  expect(s.body).toBe('December: spent ₹30,000, earned ₹10,000, overspent ₹20,000. Top: Food & Dining');
  expect(buildMonthlySummary('2026-12', [], cats, t).body).toBe('December: spent ₹0, earned ₹0, saved ₹0.');
});

test('nextSummaryTrigger = 1st of next IST month, 09:00 IST', () => {
  expect(nextSummaryTrigger(new Date('2026-11-30T20:00:00Z')).toISOString()).toBe('2027-01-01T03:30:00.000Z');
  expect(nextSummaryTrigger(new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-12-01T03:30:00.000Z');
  expect(summaryTriggerFor('2026-12').toISOString()).toBe('2027-01-01T03:30:00.000Z');
});

describe('cash/online split (#19)', () => {
  const modes = [{ id: 'c', pot: null, presetKey: 'cash' }, { id: 'u', pot: null, presetKey: 'upi' }] as PaymentMode[];
  const pe = (type: 'expense' | 'income', amountRupees: number, paymentModeId: string) => ({ type, amountRupees, categoryId: 'food', paymentModeId }) as Entry;
  const entries = [pe('expense', 10_000, 'c'), pe('expense', 30_000, 'u'), pe('income', 50_000, 'c')];

  test('pots given: body adds the spend split', () => {
    expect(buildMonthlySummary('2026-11', entries, cats, t, { modes }).body)
      .toBe('November: spent ₹40,000, earned ₹50,000, saved ₹10,000. Top: Food\nCash ₹10,000 · Online ₹30,000 spent');
  });
  test('no pots: body unchanged', () => {
    expect(buildMonthlySummary('2026-11', entries, cats, t).body).toBe('November: spent ₹40,000, earned ₹50,000, saved ₹10,000. Top: Food');
  });
});

test('pots with closing balances (#19): adds the closing line', () => {
  const modes = [{ id: 'c', pot: null, presetKey: 'cash' }] as PaymentMode[];
  const body = buildMonthlySummary('2026-11', [], cats, t, { modes, closing: { cash: 270000, online: -5000 } }).body;
  expect(body.split('\n')).toEqual(['November: spent ₹0, earned ₹0, saved ₹0.', 'Cash ₹0 · Online ₹0 spent', 'Closing: Cash ₹2,70,000 · Online −₹5,000']);
});
