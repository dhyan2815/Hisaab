import { createPaymentMode, listPaymentModes, updatePaymentMode } from '../../src/db/repo/paymentModes';
import { seedPresets } from '../../src/db/seed';
import { createTestDb } from './testDb';

test('seed sets pot on presets', () => {
  const db = createTestDb();
  seedPresets(db, 'u1');
  expect(Object.fromEntries(listPaymentModes(db).map((m) => [m.presetKey, m.pot]))).toEqual({
    upi: 'online', cash: 'cash', debit_card: 'online', credit_card: 'online', net_banking: 'online',
  });
});

test('createPaymentMode stores the chosen pot, default null', () => {
  const db = createTestDb();
  expect(createPaymentMode(db, 'u1', { name: 'Wallet', icon: 'wallet', pot: 'cash' }).pot).toBe('cash');
  expect(createPaymentMode(db, 'u1', { name: 'Paytm', icon: 'wallet' }).pot).toBeNull();
});

test('updatePaymentMode sets pot, dirty=1, bumps updatedAt', () => {
  const db = createTestDb();
  const m = createPaymentMode(db, 'u1', { name: 'Wallet', icon: 'wallet' });
  const u = updatePaymentMode(db, m.id, { pot: 'cash' });
  expect(u.pot).toBe('cash');
  expect(u.dirty).toBe(1);
  expect(u.updatedAt >= m.updatedAt).toBe(true);
  expect(u.name).toBe('Wallet');
});

test('rejects an unknown pot', () => {
  const db = createTestDb();
  expect(() => createPaymentMode(db, 'u1', { name: 'X', icon: 'x', pot: 'credit' as never })).toThrow('pot');
});
