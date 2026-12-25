import { FETCH_TIMEOUT_MS, timedFetch } from '../../src/lib/timedFetch';

test('a request that never answers fails after the timeout instead of hanging', async () => {
  jest.useFakeTimers();
  const real = global.fetch;
  global.fetch = ((_: string, init: RequestInit) =>
    new Promise((_ok, fail) => init.signal!.addEventListener('abort', () => fail(new Error('aborted'))))) as typeof fetch;
  try {
    const failed = expect(timedFetch('https://api')).rejects.toThrow('aborted');
    jest.advanceTimersByTime(FETCH_TIMEOUT_MS);
    await failed;
  } finally {
    global.fetch = real;
    jest.useRealTimers();
  }
});
