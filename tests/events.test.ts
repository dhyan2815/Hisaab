import { afterEntryWrite, registerAfterWrite } from '../src/events/afterEntryWrite';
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
