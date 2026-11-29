import { keypadReducer, MAX_PAISE, type KeypadKey } from '../../src/components/keypad';
import { dayRows } from '../../src/domain/home';
import { otherPot, transferInput } from '../../src/domain/moveMoney';
import type { Entry, Transfer } from '../../src/db/schema';

const typed = (keys: KeypadKey[]) => keys.reduce(keypadReducer, '');
const at = new Date('2026-11-28T18:20:00Z'); // 23:50 IST

describe('transferInput (Move money Save)', () => {
  it('builds an Online → Cash transfer, trimming the note', () => {
    expect(transferInput('2000', 'online', at, '  ATM  ')).toEqual({ fromPot: 'online', toPot: 'cash', amountPaise: 200000, occurredAt: at, note: 'ATM' });
    expect(transferInput('12.5', 'cash', at, '')).toEqual({ fromPot: 'cash', toPot: 'online', amountPaise: 1250, occurredAt: at, note: null });
  });
  it.each([
    ['empty', []],
    ['zero', ['0']],
    ['zero with decimals', ['0', '.', '0', '0']],
    ['leading dot only', ['.']],
  ] as [string, KeypadKey[]][])('Save is disabled for %s', (_, keys) => {
    expect(transferInput(typed(keys), 'online', at, '')).toBeNull();
  });
  it('messy keypad input behaves exactly as in Add (Review Focus 3)', () => {
    expect(transferInput(typed(['1', '.', '.', '2']), 'online', at, '')!.amountPaise).toBe(120);
    expect(transferInput(typed(['1', '.', '2', '5', '9']), 'online', at, '')!.amountPaise).toBe(125);
    expect(transferInput(typed(['0', '0', '5']), 'online', at, '')!.amountPaise).toBe(500);
    const nines = typed(['9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '.', '9', '9', '9']);
    expect(transferInput(nines, 'online', at, '')!.amountPaise).toBe(MAX_PAISE);
  });
  it('otherPot flips', () => {
    expect(otherPot('cash')).toBe('online');
    expect(otherPot('online')).toBe('cash');
  });
});

describe('dayRows', () => {
  const e = (id: string, occurredAt: string, type: 'expense' | 'income' = 'expense', amountPaise = 1000) =>
    ({ id, occurredAt, occurredDate: occurredAt.slice(0, 10), type, amountPaise, createdAt: occurredAt }) as Entry;
  const tr = (id: string, occurredAt: string, fromPot: 'cash' | 'online' = 'online') =>
    ({ id, occurredAt, occurredDate: occurredAt.slice(0, 10), fromPot, toPot: fromPot === 'online' ? 'cash' : 'online', amountPaise: 200000, createdAt: occurredAt }) as Transfer;

  it('merges newest first under day headers; transfers never change the day net', () => {
    const rows = dayRows(
      [e('a', '2026-11-28T10:00:00.000Z'), e('b', '2026-11-27T10:00:00.000Z', 'income', 5000)],
      [tr('t1', '2026-11-28T12:00:00.000Z'), tr('t2', '2026-11-26T09:00:00.000Z')],
    );
    expect(rows.map((r) => (r.kind === 'day' ? `${r.date}:${r.net}` : r.kind === 'entry' ? r.entry.id : r.transfer.id)))
      .toEqual(['2026-11-28:-1000', 't1', 'a', '2026-11-27:5000', 'b', '2026-11-26:0', 't2']);
  });

});
