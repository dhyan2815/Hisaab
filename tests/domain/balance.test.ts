import { computeBalance } from '../../src/domain/balance';

const e = (type: 'expense' | 'income', amountPaise: number, occurredDate: string) => ({ type, amountPaise, occurredDate });

test('opening + income − expense', () => {
  expect(computeBalance(10000, '2026-11-01', [e('income', 5000, '2026-11-02'), e('expense', 3000, '2026-11-03')])).toBe(12000);
});

test('entries before startDate are ignored; startDate itself counts', () => {
  expect(computeBalance(10000, '2026-11-10', [e('expense', 9999, '2026-11-09'), e('expense', 1000, '2026-11-10')])).toBe(9000);
});

test('negative result allowed', () => {
  expect(computeBalance(1000, '2026-11-01', [e('expense', 5000, '2026-11-01')])).toBe(-4000);
});
