import { googleSignOut } from '../../src/auth/googleClient';
import { signIn } from '../../src/auth/signIn';
import type { AppDb } from '../../src/db/types';

jest.mock('expo-notifications', () => ({}));
jest.mock('../../src/auth/secureStore', () => ({ secureStore: {} }));
jest.mock('../../src/auth/googleClient', () => ({
  googleIdToken: async () => ({ idToken: 'x', name: 'Asha', email: 'asha@example.com' }),
  googleSignOut: jest.fn(async () => {}),
}));

const identity = { userId: 'acct-1', token: 'a'.repeat(64), linked: true };
/** The server answers with `userId`; the user answers `go` when asked about a different account. */
const run = async (userId: string, go: boolean) => {
  const body = { userId, token: 'b'.repeat(64), profile: { name: 'Asha', email: 'asha@example.com', phone: null, confirmed: true } };
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(body)));
  const restart = jest.fn(async () => {});
  const confirmOther = jest.fn(async () => go);
  const done = await signIn({ db: {} as AppDb, identity, restart }, confirmOther);
  return { done, asked: confirmOther.mock.calls.length, changed: restart.mock.calls.length };
};
beforeEach(() => jest.useFakeTimers()); // timedFetch leaves a timer running
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test('the same account: goes ahead without asking', async () => {
  expect(await run('acct-1', false)).toEqual({ done: true, asked: 0, changed: 1 });
});
test('a different account, refused: nothing on the phone changes, and the picker is offered again', async () => {
  expect(await run('acct-2', false)).toEqual({ done: false, asked: 1, changed: 0 });
  expect(googleSignOut).toHaveBeenCalled();
});
test('a different account, accepted: goes ahead', async () => {
  expect(await run('acct-2', true)).toEqual({ done: true, asked: 1, changed: 1 });
});
