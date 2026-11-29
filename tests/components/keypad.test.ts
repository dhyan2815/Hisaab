import { keypadReducer, MAX_RUPEES, type KeypadKey } from '../../src/components/keypad';
import { parseRupees } from '../../src/lib/money';

const typed = (keys: KeypadKey[]) => keys.reduce(keypadReducer, '');

test('plain digits', () => expect(typed(['3', '2', '0'])).toBe('320'));
test('00 key appends two zeros', () => expect(typed(['5', '00'])).toBe('500'));
test('leading zeros collapse', () => {
  expect(typed(['0', '0', '5'])).toBe('5');
  expect(typed(['0', '0'])).toBe('0');
  expect(typed(['00'])).toBe('0');
  expect(typed(['00', '7'])).toBe('7');
});
test('11th digit refused (would exceed ₹99,99,99,999)', () => {
  const nines = Array<KeypadKey>(11).fill('9');
  expect(typed(nines)).toBe('9999999999');
  expect(parseRupees(typed(nines))).toBe(MAX_RUPEES);
  expect(typed(['9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '00'])).toBe('9999999999');
});
test('back', () => {
  expect(typed(['5', 'back'])).toBe('');
  expect(typed(['back'])).toBe('');
  expect(typed(['1', '2', 'back'])).toBe('1');
});
test('zero amounts stay zero (Save disabled by parse → 0)', () => {
  expect(parseRupees(typed(['0']))).toBe(0);
  expect(parseRupees(typed(['00', '0']))).toBe(0);
});
