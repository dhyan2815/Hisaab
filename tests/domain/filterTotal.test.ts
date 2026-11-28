import type { Entry } from '../../src/db/schema';
import { filterFromParams, filterToParams } from '../../src/domain/filterParams';
import { filterTotal } from '../../src/domain/reports';

const e = (type: Entry['type'], amountPaise: number) => ({ type, amountPaise }) as Entry;

test('filterTotal sums income and expense separately', () => {
  expect(filterTotal([e('expense', 32000), e('income', 500000), e('expense', 2000)])).toEqual({ inPaise: 500000, outPaise: 34000 });
  expect(filterTotal([])).toEqual({ inPaise: 0, outPaise: 0 });
});

describe('search query params', () => {
  test('round-trip: arrays comma-separated', () => {
    const f = { from: '2026-11-01', to: '2026-11-30', type: 'expense' as const, categoryIds: ['a', 'b'], paymentModeIds: ['c'], text: 'chai, tea', minPaise: 100, maxPaise: 5000 };
    const p = filterToParams(f);
    expect(p.categoryIds).toBe('a,b');
    expect(filterFromParams(p)).toEqual(f);
  });
  test('omits empty fields', () => {
    expect(filterToParams({ categoryIds: [], text: '' })).toEqual({});
  });
  test('drops malformed values from the URL', () => {
    expect(filterFromParams({ from: '28-11-2026', to: '2026-11-30', type: 'transfer', minPaise: '1.5', maxPaise: 'abc', categoryIds: ',,' }))
      .toEqual({ to: '2026-11-30' });
  });
  test('expo-router may hand over string[] for repeated params', () => {
    expect(filterFromParams({ categoryIds: ['a', 'b'] })).toEqual({ categoryIds: ['a', 'b'] });
  });
});
