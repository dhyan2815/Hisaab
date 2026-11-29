import { createTransfer, listTransfers, restoreTransfer, softDeleteTransfer, updateTransfer, type TransferInput } from '../../src/db/repo/transfers';
import { createTestDb } from './testDb';

const atm: TransferInput = { fromPot: 'online', toPot: 'cash', amountRupees: 200000, occurredAt: new Date('2026-11-10T06:30:00Z') };

test('23:50 IST on a UTC phone lands on the IST date', () => {
  const db = createTestDb();
  const t = createTransfer(db, 'u', { ...atm, occurredAt: new Date('2026-11-28T18:20:00Z') });
  expect(t.occurredDate).toBe('2026-11-28');
  expect(t.occurredAt).toBe('2026-11-28T18:20:00.000Z');
  expect(t).toMatchObject({ dirty: 1, deletedAt: null, note: null, userId: 'u' });
});

test.each([
  ['same pot', { toPot: 'online' }],
  ['zero amount', { amountRupees: 0 }],
  ['negative amount', { amountRupees: -5 }],
  ['non-integer amount', { amountRupees: 10.5 }],
  ['unknown pot', { fromPot: 'credit' }],
  ['note over 200', { note: 'x'.repeat(201) }],
])('rejects %s', (_, bad) => {
  expect(() => createTransfer(createTestDb(), 'u', { ...atm, ...(bad as Partial<TransferInput>) })).toThrow();
});

test('update sets dirty=1 and bumps updatedAt; rejects a patch that makes both pots equal', () => {
  const db = createTestDb();
  const t = createTransfer(db, 'u', atm);
  const u = updateTransfer(db, t.id, { amountRupees: 150000, note: 'ATM, "MG Road"' });
  expect(u).toMatchObject({ amountRupees: 150000, note: 'ATM, "MG Road"', dirty: 1, fromPot: 'online' });
  expect(u.updatedAt >= t.updatedAt).toBe(true);
  expect(() => updateTransfer(db, t.id, { fromPot: 'cash' })).toThrow();
  expect(updateTransfer(db, t.id, { fromPot: 'cash', toPot: 'online' })).toMatchObject({ fromPot: 'cash', toPot: 'online' });
});

test('soft delete hides it from the list; restore brings it back; list is newest first within a range', () => {
  const db = createTestDb();
  const a = createTransfer(db, 'u', atm);
  const b = createTransfer(db, 'u', { ...atm, occurredAt: new Date('2026-11-12T06:30:00Z') });
  createTransfer(db, 'u', { ...atm, occurredAt: new Date('2026-12-01T06:30:00Z') });
  expect(listTransfers(db, { from: '2026-11-01', to: '2026-11-30' }).map((t) => t.id)).toEqual([b.id, a.id]);
  softDeleteTransfer(db, a.id);
  expect(listTransfers(db).map((t) => t.id)).not.toContain(a.id);
  restoreTransfer(db, a.id);
  expect(listTransfers(db).map((t) => t.id)).toContain(a.id);
});
