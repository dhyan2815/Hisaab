import { applyPot, modeIdsForPot, potOf } from '../../src/domain/pots';
import type { PaymentMode } from '../../src/db/schema';

test('potOf: explicit pot wins, else cash preset → cash, else online', () => {
  expect(potOf({ pot: 'cash', presetKey: null })).toBe('cash');
  expect(potOf({ pot: 'online', presetKey: 'cash' })).toBe('online');
  expect(potOf({ pot: null, presetKey: 'cash' })).toBe('cash');
  expect(potOf({ pot: null, presetKey: 'credit_card' })).toBe('online');
  expect(potOf({ pot: null, presetKey: null })).toBe('online');
});

test('modeIdsForPot includes deleted modes', () => {
  const m = (id: string, pot: 'cash' | 'online' | null, presetKey: string | null, deletedAt: string | null = null) =>
    ({ id, pot, presetKey, deletedAt }) as PaymentMode;
  const modes = [m('a', null, 'cash'), m('b', null, 'upi'), m('c', 'cash', null, '2026-11-01T00:00:00Z'), m('d', 'online', null)];
  expect(modeIdsForPot(modes, 'cash')).toEqual(['a', 'c']);
  expect(modeIdsForPot(modes, 'online')).toEqual(['b', 'd']);
});

describe('applyPot', () => {
  const m = (id: string, pot: 'cash' | 'online' | null, presetKey: string | null, deletedAt: string | null = null) =>
    ({ id, pot, presetKey, deletedAt }) as PaymentMode;
  const modes = [m('cash', null, 'cash'), m('upi', null, 'upi'), m('old', 'cash', null, '2026-11-01T00:00:00Z')];

  it("'all' returns the filter unchanged", () => {
    const f = { from: '2026-11-01', paymentModeIds: ['upi'] };
    expect(applyPot(f, 'all', modes)).toBe(f);
  });
  it('a pot becomes its mode ids, deleted modes included', () => {
    expect(applyPot({ from: '2026-11-01' }, 'cash', modes)).toEqual({ from: '2026-11-01', paymentModeIds: ['cash', 'old'] });
  });
  it('intersects with chosen modes, and an empty intersection matches nothing', () => {
    expect(applyPot({ paymentModeIds: ['upi', 'cash'] }, 'cash', modes).paymentModeIds).toEqual(['cash']);
    expect(applyPot({ paymentModeIds: ['upi'] }, 'cash', modes).paymentModeIds).toEqual(['__none__']);
    expect(applyPot({}, 'cash', [m('upi', null, 'upi')]).paymentModeIds).toEqual(['__none__']);
  });
});
