import { parseRupeesToPaise } from '../lib/money';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back';

/** ₹99,99,99,999.99 */
export const MAX_PAISE = 99_999_999_999;

/** Pure keypad state: value is the rupee string shown, e.g. "12.5". Refuses keys that make it invalid. */
export function keypadReducer(value: string, key: KeypadKey): string {
  if (key === 'back') return value.slice(0, -1);
  if (key === '.') return value.includes('.') ? value : (value || '0') + '.';
  const next = value === '0' ? key : value + key;
  const frac = next.split('.')[1];
  if (frac !== undefined && frac.length > 2) return value;
  const paise = parseRupeesToPaise(next);
  return paise !== null && paise <= MAX_PAISE ? next : value;
}
