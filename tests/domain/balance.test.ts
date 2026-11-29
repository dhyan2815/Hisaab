import { computeBalance, computePotBalances, potOpenings, potSetupInitial, potSetupPatch, carryOpening } from '../../src/domain/balance';

const e = (type: 'expense' | 'income', amountRupees: number, occurredDate: string) => ({ type, amountRupees, occurredDate });

test('opening + income − expense', () => {
  expect(computeBalance(10000, '2026-11-01', [e('income', 5000, '2026-11-02'), e('expense', 3000, '2026-11-03')])).toBe(12000);
});

test('entries before startDate are ignored; startDate itself counts', () => {
  expect(computeBalance(10000, '2026-11-10', [e('expense', 9999, '2026-11-09'), e('expense', 1000, '2026-11-10')])).toBe(9000);
});

test('negative result allowed', () => {
  expect(computeBalance(1000, '2026-11-01', [e('expense', 5000, '2026-11-01')])).toBe(-4000);
});

describe('computePotBalances (#19)', () => {
  const modes = [
    { id: 'cash', pot: null, presetKey: 'cash' }, { id: 'upi', pot: null, presetKey: 'upi' },
    { id: 'purse', pot: 'cash' as const, presetKey: null }, { id: 'gone', pot: 'cash' as const, presetKey: null }, // 'gone' stands for a deleted mode
  ];
  const open = (cashOpeningRupees: number, cashStartDate: string, onlineOpeningRupees: number, onlineStartDate: string) =>
    ({ cashOpeningRupees, cashStartDate, onlineOpeningRupees, onlineStartDate });
  const e = (type: 'expense' | 'income', amountRupees: number, occurredDate: string, paymentModeId: string) => ({ type, amountRupees, occurredDate, paymentModeId });
  const tr = (fromPot: 'cash' | 'online', toPot: 'cash' | 'online', amountRupees: number, occurredDate: string) => ({ fromPot, toPot, amountRupees, occurredDate });

  it('ATM withdrawal moves money, total unchanged', () => {
    expect(computePotBalances(open(0, '2026-11-01', 5000000, '2026-11-01'), modes, [], [tr('online', 'cash', 200000, '2026-11-10')]))
      .toEqual({ cash: 200000, online: 4800000, total: 5000000 });
  });

  it('entries land in their mode pot; deleted mode still counts; credit card is online', () => {
    const r = computePotBalances(open(100000, '2026-11-01', 0, '2026-11-01'),
      [...modes, { id: 'cc', pot: null, presetKey: 'credit_card' }],
      [e('expense', 5000, '2026-11-02', 'cash'), e('expense', 7000, '2026-11-02', 'gone'), e('income', 900000, '2026-11-02', 'upi'),
        e('expense', 3000, '2026-11-03', 'purse'), e('expense', 40000, '2026-11-04', 'cc')], []);
    expect(r).toEqual({ cash: 85000, online: 860000, total: 945000 });
  });

  it('each transfer leg checks its own pot start date', () => {
    // online from 1 Nov, cash from 15 Nov; a 10 Nov withdrawal only lowers online (cash opening already includes it)
    expect(computePotBalances(open(300000, '2026-11-15', 5000000, '2026-11-01'), modes, [], [tr('online', 'cash', 200000, '2026-11-10')]))
      .toEqual({ cash: 300000, online: 4800000, total: 5100000 });
  });

  it('entries before a pot start date are ignored', () => {
    const r = computePotBalances(open(0, '2026-11-15', 0, '2026-11-01'), modes,
      [e('expense', 5000, '2026-11-14', 'cash'), e('expense', 6000, '2026-11-15', 'cash'), e('expense', 100, '2026-10-31', 'upi')], []);
    expect(r).toEqual({ cash: -6000, online: 0, total: -6000 });
  });
});

describe('pot setup (#19)', () => {
  const base = { potsEnabled: 1, balanceEnabled: 1, openingBalanceRupees: 300000, balanceStartDate: '2026-11-01', cashOpeningRupees: 0, cashStartDate: '2026-11-29', onlineOpeningRupees: 4500000, onlineStartDate: '2026-11-29' };

  it('prefill: last saved split, else ₹0 / today for both (single balance ignored)', () => {
    expect(potSetupInitial({ ...base, potsEnabled: 0, balanceEnabled: 0 }, '2026-12-05'))
      .toEqual({ cashOpeningRupees: 0, cashStartDate: '2026-11-29', onlineOpeningRupees: 4500000, onlineStartDate: '2026-11-29' });
    const never = { ...base, cashOpeningRupees: null, cashStartDate: null, onlineOpeningRupees: null, onlineStartDate: null };
    expect(potSetupInitial(never, '2026-12-05'))
      .toEqual({ cashOpeningRupees: 0, cashStartDate: '2026-12-05', onlineOpeningRupees: 0, onlineStartDate: '2026-12-05' });
  });

  it('save: turns both on and syncs the single balance to Cash + Online from the earlier date', () => {
    const o = { cashOpeningRupees: 40000, cashStartDate: '2026-11-20', onlineOpeningRupees: 60000, onlineStartDate: '2026-11-25' };
    expect(potSetupPatch(o)).toEqual({ balanceEnabled: 1, potsEnabled: 1, ...o, openingBalanceRupees: 100000, balanceStartDate: '2026-11-20' });
  });

  it('pots off: carried opening keeps the same balance, today-dated entries not counted twice', () => {
    const list = [e('expense', 5000, '2026-11-28'), e('income', 20000, '2026-11-29'), e('expense', 3000, '2026-11-29')];
    const opening = carryOpening(250000, '2026-11-29', list);
    expect(opening).toBe(233000);
    expect(computeBalance(opening, '2026-11-29', list)).toBe(250000);
  });

  it('potOpenings: only when pots and balance are on; unset pots fall back to the single balance', () => {
    expect(potOpenings(base)).toEqual({ cashOpeningRupees: 0, cashStartDate: '2026-11-29', onlineOpeningRupees: 4500000, onlineStartDate: '2026-11-29' });
    expect(potOpenings({ ...base, potsEnabled: 0 })).toBeNull();
    expect(potOpenings({ ...base, potsEnabled: null })).toBeNull();
    expect(potOpenings({ ...base, balanceEnabled: 0 })).toBeNull();
    const single = { cashOpeningRupees: 0, cashStartDate: '2026-11-01', onlineOpeningRupees: 300000, onlineStartDate: '2026-11-01' };
    expect(potOpenings({ ...base, cashStartDate: null })).toEqual(single);
    expect(potOpenings({ ...base, onlineOpeningRupees: null })).toEqual(single);
    expect(potOpenings({ ...base, cashStartDate: null, balanceStartDate: null })).toBeNull();
  });
});
