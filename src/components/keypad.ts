import { MAX_RUPEES, parseRupees, rupeesToInput } from '../lib/money';

export type KeypadKey = '0' | '00' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'back';

/** Pure keypad state: value is the whole-rupee string shown, e.g. "320". Refuses keys that make it invalid. */
export function keypadReducer(value: string, key: KeypadKey): string {
  if (key === 'back') return value.slice(0, -1);
  const next = (value + key).replace(/^0+(?=\d)/, ''); // leading zeros collapse: "00" → "0", "05" → "5"
  const rupees = parseRupees(next);
  return rupees !== null && rupees <= MAX_RUPEES ? next : value;
}

/**
 * A key on an amount that is already there: `typed` is null until the first key, and `was` shows until then.
 * The keypad has no minus, so a key on an amount below zero starts a new one.
 */
export const editKey = (typed: string | null, was: number, key: KeypadKey): string =>
  keypadReducer(typed ?? (was > 0 ? rupeesToInput(was) : ''), key);
