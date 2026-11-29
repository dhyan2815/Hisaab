import { parseRupees } from '../lib/money';

export type KeypadKey = '0' | '00' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'back';

/** ₹99,99,99,999 */
export const MAX_RUPEES = 9_999_999_999;

/** Pure keypad state: value is the whole-rupee string shown, e.g. "320". Refuses keys that make it invalid. */
export function keypadReducer(value: string, key: KeypadKey): string {
  if (key === 'back') return value.slice(0, -1);
  const next = (value + key).replace(/^0+(?=\d)/, ''); // leading zeros collapse: "00" → "0", "05" → "5"
  const rupees = parseRupees(next);
  return rupees !== null && rupees <= MAX_RUPEES ? next : value;
}
