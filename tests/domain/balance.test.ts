import {
  balanceAt, balanceStart, computeBalance, computePotBalances, potOpenings, potSetupInitial, potSetupPatch, carryOpening,
} from '../../src/domain/balance';

describe('balanceAt (Calendar, Reports, Day detail)', () => {
  const off = { potsEnabled: 0, balanceEnabled: 0, openingBalanceRupees: 0, balanceStartDate: null, cashOpeningRupees: null, cashStartDate: null, onlineOpeningRupees: null, onlineStartDate: null };
  const single = { ...off, balanceEnabled: 1, openingBalanceRupees: 1000, balanceStartDate: '2026-11-01' };
  const pots = { ...single, potsEnabled: 1, cashOpeningRupees: 300, cashStartDate: '2026-11-10', onlineOpeningRupees: 700, onlineStartDate: '2026-11-01' };
  const modes = [{ id: 'cash', pot: 'cash', presetKey: null }, { id: 'upi', pot: 'online', presetKey: null }] as never[];
  const en = (occurredDate: string, type: 'expense' | 'income', amountRupees: number, paymentModeId = 'upi') => ({ occurredDate, type, amountRupees, paymentModeId });
  const entries = [en('2026-10-31', 'expense', 999), en('2026-11-05', 'expense', 250), en('2026-11-20', 'income', 500, 'cash'), en('2026-12-02', 'expense', 100)];
  const transfers = [{ fromPot: 'online' as const, toPot: 'cash' as const, amountRupees: 50, occurredDate: '2026-11-15' }];

  test('off → null', () => {
    expect(balanceAt(off, modes, entries, [], 'all', '2026-11-30')).toBeNull();
    expect(balanceStart(off)).toBeNull();
  });

  test('single balance closes each month and carries over', () => {
    expect(balanceAt(single, modes, entries, [], 'all', '2026-11-30')).toBe(1000 - 250 + 500);
    expect(balanceAt(single, modes, entries, [], 'all', '2026-11-05')).toBe(750);
    expect(balanceAt(single, modes, entries, [], 'all', '2026-12-31')).toBe(1150);
    expect(balanceAt(single, modes, entries, [], 'all', '2026-10-31')).toBeNull(); // before counting began
    expect(balanceAt(single, modes, entries, [], 'cash', '2026-11-30')).toBe(1250); // pots off: pot ignored
  });

  test('pots: each from its own start; transfers move money between them', () => {
    // online: 700 − 250 − 50 = 400; cash: 300 + 50 + 500 = 850
    expect(balanceAt(pots, modes, entries, transfers, 'online', '2026-11-30')).toBe(400);
    expect(balanceAt(pots, modes, entries, transfers, 'cash', '2026-11-30')).toBe(850);
    expect(balanceAt(pots, modes, entries, transfers, 'all', '2026-11-30')).toBe(1250);
    expect(balanceAt(pots, modes, entries, transfers, 'cash', '2026-11-05')).toBeNull(); // cash starts 10 Nov
    expect(balanceAt(pots, modes, entries, transfers, 'all', '2026-11-05')).toBe(300 + 450); // cash opening counts in the total
    expect(balanceStart(pots)).toBe('2026-11-01');
  });
});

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
