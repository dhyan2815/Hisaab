import { cardFilter, categoryFilter, dayRows, filterCount, groupByDay, groupRows, incomeOnly, netParts } from '../../src/domain/home';
import { groupInput } from '../../src/lib/money';

const e = (occurredDate: string, type: 'expense' | 'income', amountRupees: number) => ({ occurredDate, type, amountRupees });

test('groups newest-first entries by IST day with net totals', () => {
  const g = groupByDay([e('2026-11-29', 'expense', 32000), e('2026-11-29', 'expense', 2000), e('2026-11-28', 'income', 800000), e('2026-11-28', 'expense', 50000)]);
  expect(g.map((x) => [x.date, x.netRupees, x.entries.length])).toEqual([['2026-11-29', -34000, 2], ['2026-11-28', 750000, 2]]);
});

test('keypad input grouping', () => {
  expect(groupInput('')).toBe('0');
  expect(groupInput('1240')).toBe('1,240');
});

describe('groupRows', () => {
  let n = 0;
  const en = (occurredAt: string, type: 'expense' | 'income', categoryId: string, amountRupees = 100) =>
    ({ id: `e${++n}`, occurredAt, occurredDate: occurredAt.slice(0, 10), type, categoryId, amountRupees });
  const shape = (rows: ReturnType<typeof groupRows>) => rows.map((r) =>
    r.kind === 'day' ? `day ${r.date} ${r.net}` : r.kind === 'group' ? `group ${r.key} ${r.count} ${r.totalRupees}`
    : r.kind === 'member' ? `  ${r.entry.id}` : `entry ${r.entry.id}`);

  const food1 = en('2026-11-30T13:00', 'expense', 'food', 120);
  const tea = en('2026-11-30T12:00', 'expense', 'tea', 20);
  const food2 = en('2026-11-30T10:00', 'expense', 'food', 300);
  const foodIn = en('2026-11-30T09:00', 'income', 'food', 50);
  const foodYday = en('2026-11-29T20:00', 'expense', 'food', 70);
  const rows = dayRows([food1, tea, food2, foodIn, foodYday]);

  test('collapsed: 2+ same-day same-type same-category fold at the newest member', () => {
    expect(shape(groupRows(rows, new Set()))).toEqual([
      'day 2026-11-30 -390', 'group 2026-11-30:expense:food 2 420', `entry ${tea.id}`, `entry ${foodIn.id}`,
      'day 2026-11-29 -70', `entry ${foodYday.id}`,
    ]);
  });

  test('expanded: members follow the group, newest first', () => {
    expect(shape(groupRows(rows, new Set(['2026-11-30:expense:food']))).slice(1, 4)).toEqual([
      'group 2026-11-30:expense:food 2 420', `  ${food1.id}`, `  ${food2.id}`,
    ]);
  });

  test('only the final member is marked last, and the mark moves when that entry goes', () => {
    const food3 = en('2026-11-30T08:00', 'expense', 'food', 10);
    const open = new Set(['2026-11-30:expense:food']);
    const marks = (list: Parameters<typeof dayRows>[0]) => groupRows(dayRows(list as typeof food1[]), open)
      .flatMap((r) => (r.kind === 'member' ? [[r.entry.id, r.last]] : []));
    expect(marks([food1, tea, food2, food3])).toEqual([[food1.id, false], [food2.id, false], [food3.id, true]]);
    expect(marks([food1, tea, food2])).toEqual([[food1.id, false], [food2.id, true]]);
  });

  test('a group of 2 that loses one entry becomes a plain row; output is stable', () => {
    const fewer = dayRows([food1, tea]);
    expect(shape(groupRows(fewer, new Set(['2026-11-30:expense:food'])))).toEqual(['day 2026-11-30 -140', `entry ${food1.id}`, `entry ${tea.id}`]);
    expect(groupRows(rows, new Set())).toEqual(groupRows(rows, new Set()));
  });
});

test('cardFilter drops the In/Out type and keeps the rest', () => {
  expect(cardFilter({ type: 'expense', categoryIds: ['a'] })).toEqual({ categoryIds: ['a'] });
  expect(cardFilter({ type: 'income' })).toEqual({});
});

test('categoryFilter keeps type and categories only', () => {
  expect(categoryFilter({ type: 'expense', categoryIds: ['a'], from: '2026-12-01', to: undefined, minRupees: 5, text: 'x' }))
    .toEqual({ type: 'expense', categoryIds: ['a'] });
  expect(categoryFilter({ categoryIds: [] }).categoryIds).toBeUndefined();
  // Spread before the month's dates, it can't remove them.
  expect(Object.keys(categoryFilter({ from: undefined, to: undefined })).sort()).toEqual(['categoryIds', 'type']);
});

test('filterCount counts the parts that are on', () => {
  expect(filterCount({})).toBe(0);
  expect(filterCount({ categoryIds: [] })).toBe(0);
  expect(filterCount({ type: 'income' })).toBe(1);
  expect(filterCount({ categoryIds: ['a', 'b'] })).toBe(2);
  expect(filterCount({ type: 'expense', categoryIds: ['a'] })).toBe(2);
});

test('incomeOnly: the filter leaves no spending to shade', () => {
  const cats = new Map([['fuel', { type: 'expense' as const }], ['salary', { type: 'income' as const }]]);
  expect(incomeOnly({}, cats)).toBe(false);
  expect(incomeOnly({ type: 'income' }, cats)).toBe(true);
  expect(incomeOnly({ type: 'expense' }, cats)).toBe(false);
  expect(incomeOnly({ categoryIds: ['salary'] }, cats)).toBe(true);
  expect(incomeOnly({ categoryIds: ['salary', 'fuel'] }, cats)).toBe(false);
  expect(incomeOnly({ categoryIds: [] }, cats)).toBe(false);
});

test('netParts carries sign and colour apart from the amount', () => {
  expect(netParts(200)).toEqual({ rupees: 200, type: 'income', prefix: '+' });
  expect(netParts(-300)).toEqual({ rupees: 300, type: 'expense', prefix: '−' });
  expect(netParts(0)).toEqual({ rupees: 0, type: undefined, prefix: '' });
});
