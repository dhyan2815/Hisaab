import {
  balanceAt, balanceOn, balanceTrend, computeBalance, computePotBalances, potNow, potOpenings, potSetupPatch, potsFromNow, carryOpening,
} from '../../src/domain/balance';

describe('balanceAt (Calendar, Reports, Day detail)', () => {
  const off = { potsEnabled: 0, balanceEnabled: 0, openingBalanceRupees: 0, balanceStartDate: null, cashOpeningRupees: null, cashStartDate: null, onlineOpeningRupees: null, onlineStartDate: null };
  const single = { ...off, balanceEnabled: 1, openingBalanceRupees: 1000, balanceStartDate: '2026-11-01' };
  const pots = { ...single, potsEnabled: 1, cashOpeningRupees: 300, cashStartDate: '2026-11-10', onlineOpeningRupees: 700, onlineStartDate: '2026-11-01' };
  const modes = [{ id: 'cash', pot: 'cash', presetKey: null }, { id: 'upi', pot: 'online', presetKey: null }] as never[];
  const en = (occurredDate: string, type: 'expense' | 'income', amountRupees: number, paymentModeId = 'upi') => ({ occurredDate, type, amountRupees, paymentModeId });
  const entries = [en('2026-10-31', 'expense', 999), en('2026-11-05', 'expense', 250), en('2026-11-20', 'income', 500, 'cash'), en('2026-12-02', 'expense', 100)];

  test('off → null', () => {
    expect(balanceAt(off, modes, entries, 'all', '2026-11-30')).toBeNull();
    expect(balanceOn(off)).toBe(false);
  });

  test('single balance: every entry counts, whatever its date (#40)', () => {
    expect(balanceAt(single, modes, entries, 'all', '2026-11-30')).toBe(1000 - 999 - 250 + 500);
    expect(balanceAt(single, modes, entries, 'all', '2026-11-05')).toBe(1000 - 999 - 250);
    expect(balanceAt(single, modes, entries, 'all', '2026-12-31')).toBe(1000 - 999 - 250 + 500 - 100);
    expect(balanceAt(single, modes, entries, 'all', '2026-10-31')).toBe(1); // a day before the start still shows a balance
    expect(balanceAt(single, modes, entries, 'all', '2026-10-30')).toBe(1000); // nothing yet: just the starting amount
    expect(balanceAt(single, modes, entries, 'cash', '2026-11-30')).toBe(251); // pots off: pot ignored
  });

  test('dad\'s case: entry on 25 Nov, tracking from 26 Nov', () => {
    const s = { ...off, balanceEnabled: 1, openingBalanceRupees: 10000, balanceStartDate: '2026-11-26' };
    const list = [en('2026-11-25', 'expense', 500), en('2026-11-27', 'expense', 1000)];
    expect(balanceAt(s, modes, list, 'all', '2026-11-30')).toBe(8500);
    expect(balanceAt(s, modes, list, 'all', '2026-11-25')).toBe(9500);
    expect(balanceAt(s, modes, list.slice(1), 'all', '2026-11-30')).toBe(9000); // deleting the 25 Nov entry undoes it
  });

  test('pots: start dates never filter', () => {
    // online: 700 − 999 − 250 = −549; cash: 300 + 500 = 800
    expect(balanceAt(pots, modes, entries, 'online', '2026-11-30')).toBe(-549);
    expect(balanceAt(pots, modes, entries, 'cash', '2026-11-30')).toBe(800);
    expect(balanceAt(pots, modes, entries, 'all', '2026-11-30')).toBe(251);
    expect(balanceAt(pots, modes, entries, 'cash', '2026-11-05')).toBe(300); // before cash's date: still shown
    expect(balanceAt(pots, modes, entries, 'all', '2026-11-05')).toBe(300 + 700 - 999 - 250);
    expect(balanceOn(pots)).toBe(true);
  });
});

const e = (type: 'expense' | 'income', amountRupees: number, occurredDate: string) => ({ type, amountRupees, occurredDate });

test('opening + income − expense', () => {
  expect(computeBalance(10000, [e('income', 5000, '2026-11-02'), e('expense', 3000, '2026-11-03')])).toBe(12000);
});

test('every entry counts, including ones dated before the start (#40)', () => {
  expect(computeBalance(10000, [e('expense', 500, '2026-11-25'), e('expense', 1000, '2026-11-27')])).toBe(8500);
});

test('negative result allowed', () => {
  expect(computeBalance(1000, [e('expense', 5000, '2026-11-01')])).toBe(-4000);
});

describe('balanceTrend (Home, last 30 days)', () => {
  const today = '2026-12-24';

  test('30 days, oldest first, ending at the balance shown', () => {
    const r = balanceTrend(1000, [e('expense', 200, today), e('income', 500, '2026-12-01')], today);
    expect(r).toHaveLength(30);
    expect(r[29]).toBe(1000);
    expect(r[28]).toBe(1200); // before today's expense
    expect(r[6]).toBe(1200); // 1 Dec, income in
    expect(r[5]).toBe(700); // 30 Nov, before it
    expect(r[0]).toBe(700);
  });

  test('a future-dated entry is already in the balance, so it only moves today (#40)', () => {
    const r = balanceTrend(1000, [e('expense', 300, '2026-12-28')], today);
    expect(r.slice(28)).toEqual([1300, 1000]);
  });

  test('entries on or before the first day do not bend the line', () => {
    // 25 Nov is the first of the 30 days: its point is that day's closing balance.
    expect(balanceTrend(1000, [e('expense', 300, '2026-11-25'), e('income', 900, '2026-10-01')], today)).toEqual(Array(30).fill(1000));
    expect(balanceTrend(1000, [e('expense', 300, '2026-11-26')], today).slice(0, 2)).toEqual([1300, 1000]);
  });

  test('no entries: flat; an overdrawn balance stays negative', () => {
    expect(balanceTrend(500, [], today)).toEqual(Array(30).fill(500));
    expect(balanceTrend(-2300, [e('expense', 100, today)], today).slice(28)).toEqual([-2200, -2300]);
  });
});

describe('computePotBalances (#19)', () => {
  const modes = [
    { id: 'cash', pot: null, presetKey: 'cash' }, { id: 'upi', pot: null, presetKey: 'upi' },
    { id: 'purse', pot: 'cash' as const, presetKey: null }, { id: 'gone', pot: 'cash' as const, presetKey: null }, // 'gone' stands for a deleted mode
  ];
  const open = (cashOpeningRupees: number, cashStartDate: string, onlineOpeningRupees: number, onlineStartDate: string) =>
    ({ cashOpeningRupees, cashStartDate, onlineOpeningRupees, onlineStartDate });
  const e = (type: 'expense' | 'income', amountRupees: number, occurredDate: string, paymentModeId: string) => ({ type, amountRupees, occurredDate, paymentModeId });
  const pick = ({ cash, online, total }: { cash: number; online: number; total: number }) => ({ cash, online, total });

  it('in / out per pot for Home rows; balance = opening + in − out (#40)', () => {
    const r = computePotBalances(open(1000, '2026-11-01', 5000, '2026-11-01'), modes,
      [e('income', 2000, '2026-11-02', 'cash'), e('expense', 1710, '2026-11-03', 'purse'), e('income', 20000, '2026-11-02', 'upi'), e('expense', 3928, '2026-11-04', 'upi')]);
    expect(r).toEqual({ cash: 1290, online: 21072, total: 22362, in: { cash: 2000, online: 20000 }, out: { cash: 1710, online: 3928 } });
  });

  it('entries land in their mode pot; deleted mode still counts; credit card is online', () => {
    const r = computePotBalances(open(100000, '2026-11-01', 0, '2026-11-01'),
      [...modes, { id: 'cc', pot: null, presetKey: 'credit_card' }],
      [e('expense', 5000, '2026-11-02', 'cash'), e('expense', 7000, '2026-11-02', 'gone'), e('income', 900000, '2026-11-02', 'upi'),
        e('expense', 3000, '2026-11-03', 'purse'), e('expense', 40000, '2026-11-04', 'cc')]);
    expect(pick(r)).toEqual({ cash: 85000, online: 860000, total: 945000 });
  });

  it('entries before a pot start date count (#40)', () => {
    const r = computePotBalances(open(0, '2026-11-15', 0, '2026-11-01'), modes,
      [e('expense', 5000, '2026-11-14', 'cash'), e('expense', 6000, '2026-11-15', 'cash'), e('expense', 100, '2026-10-31', 'upi')]);
    expect(pick(r)).toEqual({ cash: -11000, online: -100, total: -11100 });
  });
});

describe('pot setup (#19)', () => {
  const base = { potsEnabled: 1, balanceEnabled: 1, openingBalanceRupees: 300000, balanceStartDate: '2026-11-01', cashOpeningRupees: 0, cashStartDate: '2026-11-29', onlineOpeningRupees: 4500000, onlineStartDate: '2026-11-29' };

  const modes = [{ id: 'cash', pot: null, presetKey: 'cash' }, { id: 'upi', pot: null, presetKey: 'upi' }];
  const en = (type: 'expense' | 'income', amountRupees: number, paymentModeId: string, occurredDate = '2026-12-02') => ({ type, amountRupees, occurredDate, paymentModeId });
  const list = [en('income', 52500, 'upi'), en('expense', 43440, 'upi'), en('expense', 1650, 'cash')];
  const split = { ...base, cashOpeningRupees: 2350, cashStartDate: '2026-12-01', onlineOpeningRupees: 4700, onlineStartDate: '2026-12-01' };

  it('potNow: what Home shows; the last split while off; null when never set up (single balance ignored)', () => {
    expect(potNow(split, modes, list)).toEqual({ cash: 700, online: 13760 });
    expect(potNow({ ...split, potsEnabled: 0 }, modes, list)).toEqual({ cash: 700, online: 13760 });
    const never = { ...base, cashOpeningRupees: null, cashStartDate: null, onlineOpeningRupees: null, onlineStartDate: null };
    expect(potNow({ ...never, potsEnabled: 0 }, modes, list)).toBeNull();
    // Pots on without a split: Home counts the single balance as Online, so that is what shows.
    expect(potNow(never, modes, list)).toEqual({ cash: -1650, online: 309060 });
  });

  it('potsFromNow: Home then shows exactly what was typed, future-dated entries included (#40)', () => {
    const all = [...list, en('expense', 500, 'cash', '2027-01-05')];
    const o = potsFromNow({ cash: 900, online: 20000 }, split, modes, all, '2026-12-24');
    expect(o).toEqual({ cashOpeningRupees: 900 + 1650 + 500, cashStartDate: '2026-12-24', onlineOpeningRupees: 20000 - 9060, onlineStartDate: '2026-12-24' });
    expect(potNow({ ...split, ...o }, modes, all)).toEqual({ cash: 900, online: 20000 });
  });

  it('potsFromNow: an untouched pot keeps its starting amount and date; never set up counts as ₹0 now', () => {
    expect(potsFromNow({ cash: null, online: 100 }, split, modes, list, '2026-12-24'))
      .toEqual({ cashOpeningRupees: 2350, cashStartDate: '2026-12-01', onlineOpeningRupees: 100 - 9060, onlineStartDate: '2026-12-24' });
    const never = { ...base, potsEnabled: 0, cashOpeningRupees: null, cashStartDate: null, onlineOpeningRupees: null, onlineStartDate: null };
    const o = potsFromNow({ cash: null, online: null }, never, modes, list, '2026-12-24');
    expect(potNow({ ...never, ...o }, modes, list)).toEqual({ cash: 0, online: 0 });
  });

  it('save: turns both on and syncs the single balance to Cash + Online from the earlier date', () => {
    const o = { cashOpeningRupees: 40000, cashStartDate: '2026-11-20', onlineOpeningRupees: 60000, onlineStartDate: '2026-11-25' };
    expect(potSetupPatch(o)).toEqual({ balanceEnabled: 1, potsEnabled: 1, ...o, openingBalanceRupees: 100000, balanceStartDate: '2026-11-20' });
  });

  it('pots off: carried opening keeps the same balance, entries not counted twice', () => {
    const list = [e('expense', 5000, '2026-11-28'), e('income', 20000, '2026-11-29'), e('expense', 3000, '2026-11-29')];
    const opening = carryOpening(250000, list);
    expect(opening).toBe(238000);
    expect(computeBalance(opening, list)).toBe(250000);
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
