import { defaultModeId, deletePlan, pickableIds } from '../../src/domain/presets';
import { presetId } from '../../src/lib/ids';


test('pickableIds keeps live rows plus the one deleted row being edited', () => {
  const rows = [
    { id: 'a', deletedAt: null }, { id: 'b', deletedAt: '2026-11-01T00:00:00.000Z' }, { id: 'c', deletedAt: '2026-11-01T00:00:00.000Z' },
  ];
  expect(pickableIds(rows).map((r) => r.id)).toEqual(['a']);
  expect(pickableIds(rows, 'b').map((r) => r.id)).toEqual(['a', 'b']);
});

test('defaultModeId falls back to the first live mode when the last-used one is deleted', () => {
  const live = [{ id: 'cash' }, { id: 'upi' }];
  expect(defaultModeId('deleted', live)).toBe('cash');
  expect(defaultModeId('upi', live)).toBe('upi');
  expect(defaultModeId(undefined, live)).toBe('cash');
  expect(defaultModeId('x', [])).toBeUndefined();
});

test('deletePlan: Other is permanent (even renamed), the last mode stays, everything else can go', () => {
  const U = 'u1';
  const row = (key: string) => ({ id: presetId(U, key), userId: U });
  expect(deletePlan(row('cat:other_expense'), 'category', 5)).toBe('other');
  expect(deletePlan(row('cat:other_income'), 'category', 5)).toBe('other');
  expect(deletePlan(row('cat:fuel'), 'category', 1)).toBe('allowed');
  expect(deletePlan({ id: 'custom', userId: U }, 'category', 0)).toBe('allowed');
  expect(deletePlan(row('mode:upi'), 'paymentMode', 1)).toBe('lastMode');
  expect(deletePlan({ id: 'custom', userId: U }, 'paymentMode', 2)).toBe('allowed');
});
