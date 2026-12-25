import { presetId } from '../../src/lib/ids';
import { seedPresets } from '../../src/db/seed';
import { rescheduleMonthlySummary } from '../../src/notify/monthlySummary';
import { SignedOut } from '../../src/sync/remote';
import type { Remote } from '../../src/sync/sync';
import { startSync, syncNow } from '../../src/sync/useSync';
import { createTestDb } from '../db/testDb';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: async () => ({ isConnected: true }), addEventListener: () => () => {} },
}));

const NOW = new Date('2026-12-20T08:00:00Z');
const at = '2026-12-10T06:00:00.000Z';
const entry = {
  id: '00000000-0000-4000-8000-000000000001', userId: 'u1', type: 'expense', amountRupees: 100, occurredAt: at, occurredDate: '2026-12-10',
  categoryId: presetId('u1', 'cat:food'), paymentModeId: presetId('u1', 'mode:cash'), note: null, createdAt: at, updatedAt: at, deletedAt: null,
};

/** Syncs a new phone once and returns the ids scheduled after it. */
async function syncNewPhone(pull: Remote['pull']) {
  const db = createTestDb();
  seedPresets(db, 'u1');
  const schedule = jest.fn().mockResolvedValue(undefined);
  const scheduler = { cancel: async () => {}, schedule };
  await rescheduleMonthlySummary(db, NOW, scheduler);
  expect(schedule).not.toHaveBeenCalled(); // empty phone, empty month
  const stop = startSync(db, { push: async () => {}, pull }, undefined, () => rescheduleMonthlySummary(db, NOW, scheduler));
  await syncNow();
  stop();
  return schedule.mock.calls.map((c) => c[0]);
}

test('entries brought in by a sync schedule the summary (#103)', async () => {
  expect(await syncNewPhone(async (table) => ({ rows: table === 'entries' ? [entry] : [], cursor: null }))).toContain('monthly-summary:2026-12');
});

test('also when the sync fails after storing the entries', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await syncNewPhone(async (table) => {
    if (table === 'budgets') throw new Error('offline');
    return { rows: table === 'entries' ? [entry] : [], cursor: null };
  })).toContain('monthly-summary:2026-12');
  warn.mockRestore();
});

test('not when the server refused the token: this phone may be being wiped (#101)', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const refuse = async () => { throw new SignedOut(); };
  const onSignedOut = jest.fn();
  const afterSync = jest.fn().mockResolvedValue(undefined);
  const stop = startSync(createTestDb(), { push: refuse, pull: refuse }, onSignedOut, afterSync);
  await syncNow();
  stop();
  expect(onSignedOut).toHaveBeenCalled();
  expect(afterSync).not.toHaveBeenCalled();
  warn.mockRestore();
});
