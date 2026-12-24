import { afterEntryWrite, flushAfterWrite, queueAfterWrite, registerAfterWrite } from '../src/events/afterEntryWrite';
import type { AppDb } from '../src/db/types';

test('afterEntryWrite runs hooks in order and survives a failing hook', async () => {
  const calls: string[] = [];
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const offs = [
    registerAfterWrite(() => { calls.push('a'); }),
    registerAfterWrite(() => { throw new Error('boom'); }),
    registerAfterWrite(async () => { calls.push('c'); }),
  ];
  await afterEntryWrite({} as AppDb);
  expect(calls).toEqual(['a', 'c']);
  offs.forEach((off) => off());
  await afterEntryWrite({} as AppDb);
  expect(calls).toEqual(['a', 'c']);
  warn.mockRestore();
});

test('a quick run of writes runs the hooks once, and leaving the app runs them at once', () => {
  jest.useFakeTimers();
  const hook = jest.fn();
  const off = registerAfterWrite(hook);
  queueAfterWrite({} as AppDb);
  queueAfterWrite({} as AppDb);
  expect(hook).not.toHaveBeenCalled();
  jest.advanceTimersByTime(400);
  expect(hook).toHaveBeenCalledTimes(1);
  queueAfterWrite({} as AppDb);
  flushAfterWrite();
  expect(hook).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1000);
  flushAfterWrite();
  expect(hook).toHaveBeenCalledTimes(2);
  off();
  jest.useRealTimers();
});
