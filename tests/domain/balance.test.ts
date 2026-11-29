import { computeBalance, computePotBalances, potOpenings, potSetupDefaults } from '../../src/domain/balance';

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

describe('computePotBalances (#19)', () => {
  const modes = [
    { id: 'cash', pot: null, presetKey: 'cash' }, { id: 'upi', pot: null, presetKey: 'upi' },
    { id: 'purse', pot: 'cash' as const, presetKey: null }, { id: 'gone', pot: 'cash' as const, presetKey: null }, // 'gone' stands for a deleted mode
  ];
  const open = (cashOpeningPaise: number, cashStartDate: string, onlineOpeningPaise: number, onlineStartDate: string) =>
    ({ cashOpeningPaise, cashStartDate, onlineOpeningPaise, onlineStartDate });
  const e = (type: 'expense' | 'income', amountPaise: number, occurredDate: string, paymentModeId: string) => ({ type, amountPaise, occurredDate, paymentModeId });
  const tr = (fromPot: 'cash' | 'online', toPot: 'cash' | 'online', amountPaise: number, occurredDate: string) => ({ fromPot, toPot, amountPaise, occurredDate });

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
  const base = { potsEnabled: 1, balanceEnabled: 1, openingBalancePaise: 300000, balanceStartDate: '2026-11-01', cashOpeningPaise: 0, cashStartDate: '2026-11-29', onlineOpeningPaise: 4500000, onlineStartDate: '2026-11-29' };

  it('defaults: online = current total (never below 0), cash = 0, both from today', () => {
    expect(potSetupDefaults(4825000, '2026-11-29')).toEqual({ onlineOpeningPaise: 4825000, onlineStartDate: '2026-11-29', cashOpeningPaise: 0, cashStartDate: '2026-11-29' });
    expect(potSetupDefaults(null, '2026-11-29').onlineOpeningPaise).toBe(0);
    expect(potSetupDefaults(-5000, '2026-11-29').onlineOpeningPaise).toBe(0);
  });

  it('potOpenings: only when pots and balance are on; unset pots fall back to the single balance', () => {
    expect(potOpenings(base)).toEqual({ cashOpeningPaise: 0, cashStartDate: '2026-11-29', onlineOpeningPaise: 4500000, onlineStartDate: '2026-11-29' });
    expect(potOpenings({ ...base, potsEnabled: 0 })).toBeNull();
    expect(potOpenings({ ...base, potsEnabled: null })).toBeNull();
    expect(potOpenings({ ...base, balanceEnabled: 0 })).toBeNull();
    const single = { cashOpeningPaise: 0, cashStartDate: '2026-11-01', onlineOpeningPaise: 300000, onlineStartDate: '2026-11-01' };
    expect(potOpenings({ ...base, cashStartDate: null })).toEqual(single);
    expect(potOpenings({ ...base, onlineOpeningPaise: null })).toEqual(single);
    expect(potOpenings({ ...base, cashStartDate: null, balanceStartDate: null })).toBeNull();
  });
});
