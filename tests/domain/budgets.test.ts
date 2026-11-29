import { budgetProgress, thresholdsToSend } from '../../src/domain/budgets';
import type { Budget, Entry } from '../../src/db/schema';

test('thresholdsToSend', () => {
  expect(thresholdsToSend(0.85, [])).toEqual([80]);
  expect(thresholdsToSend(1.2, [])).toEqual([80, 100]);
  expect(thresholdsToSend(1.2, [80])).toEqual([100]);
  expect(thresholdsToSend(0.5, [])).toEqual([]);
  expect(thresholdsToSend(0.8, [])).toEqual([80]);
  expect(thresholdsToSend(1, [80, 100])).toEqual([]);
});

const e = (type: 'expense' | 'income', amountRupees: number, categoryId: string) => ({ type, amountRupees, categoryId }) as Entry;
const entries = [e('expense', 300, 'food'), e('expense', 200, 'fuel'), e('income', 5000, 'salary')];

test('overall budget counts every expense, ignores income', () => {
  expect(budgetProgress({ categoryId: null, limitRupees: 1000 } as Budget, entries)).toEqual({ spentRupees: 500, ratio: 0.5 });
});

test('category budget counts only that category', () => {
  expect(budgetProgress({ categoryId: 'food', limitRupees: 1000 } as Budget, entries)).toEqual({ spentRupees: 300, ratio: 0.3 });
});
