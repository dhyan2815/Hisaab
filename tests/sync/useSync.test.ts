import { startSync } from '../../src/sync/useSync';
import { SignedOut } from '../../src/sync/remote';
import type { Remote } from '../../src/sync/sync';
import { createTestDb } from '../db/testDb';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: async () => ({ isConnected: true }), addEventListener: () => () => {} },
}));

const settle = () => new Promise((r) => setTimeout(r, 20));
/** An empty device syncs at once; every call fails with `error` once `release` runs. */
const failing = (error: Error) => {
  let release = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const fail = async () => { await gate; throw error; };
  return { remote: { push: fail, pull: fail } as Remote, release };
};

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));

test('a refused token is reported once the sync fails', async () => {
  const onSignedOut = jest.fn();
  const { remote, release } = failing(new SignedOut());
  const stop = startSync(createTestDb(), remote, onSignedOut);
  release();
  await settle();
  expect(onSignedOut).toHaveBeenCalledTimes(1);
  stop();
});

test('any other failure is not a sign-out', async () => {
  const onSignedOut = jest.fn();
  const { remote, release } = failing(new Error('sync /api/pull failed: 500'));
  const stop = startSync(createTestDb(), remote, onSignedOut);
  release();
  await settle();
  expect(onSignedOut).not.toHaveBeenCalled();
  stop();
});

test('a sync that was stopped says nothing: its old token must not sign out the new sign-in', async () => {
  const onSignedOut = jest.fn();
  const { remote, release } = failing(new SignedOut());
  startSync(createTestDb(), remote, onSignedOut)();
  await settle();
  release();
  await settle();
  expect(onSignedOut).not.toHaveBeenCalled();
});
