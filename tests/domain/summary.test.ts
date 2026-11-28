import i18n from '../../src/i18n';
import { buildMonthlySummary, nextSummaryTrigger, summaryTriggerFor } from '../../src/domain/summary';
import type { Category, Entry } from '../../src/db/schema';

const cat = (id: string, name: string, presetKey: string | null = null) => ({ id, name, presetKey }) as Category;
const e = (type: 'expense' | 'income', amountPaise: number, categoryId: string) => ({ type, amountPaise, categoryId }) as Entry;
const cats = [cat('food', 'Food'), cat('fuel', 'Fuel'), cat('sal', 'Salary')];
const t = i18n.getFixedT('en');

test('en summary text, exactly', () => {
  const entries = [e('expense', 1_000_000, 'food'), e('expense', 820_000, 'fuel'), e('income', 2_500_000, 'sal')];
  expect(buildMonthlySummary('2026-11', entries, cats, t)).toEqual({
    title: expect.any(String),
    body: 'November: spent ₹18,200.00, earned ₹25,000.00, saved ₹6,800.00. Top: Food',
  });
});

test('"overspent" when spending beats income; preset names translated; no Top when no expenses', () => {
  const s = buildMonthlySummary('2026-12', [e('expense', 30_000, 'x'), e('income', 10_000, 'sal')], [cat('x', 'Food & Dining', 'food')], t);
  expect(s.body).toBe('December: spent ₹300.00, earned ₹100.00, overspent ₹200.00. Top: Food & Dining');
  expect(buildMonthlySummary('2026-12', [], cats, t).body).toBe('December: spent ₹0.00, earned ₹0.00, saved ₹0.00.');
});

test('nextSummaryTrigger = 1st of next IST month, 09:00 IST', () => {
  expect(nextSummaryTrigger(new Date('2026-11-30T20:00:00Z')).toISOString()).toBe('2027-01-01T03:30:00.000Z');
  expect(nextSummaryTrigger(new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-12-01T03:30:00.000Z');
  expect(summaryTriggerFor('2026-12').toISOString()).toBe('2027-01-01T03:30:00.000Z');
});
