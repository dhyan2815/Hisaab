import { keypadReducer, type KeypadKey } from '../../src/components/keypad';
import { MAX_RUPEES, parseRupees } from '../../src/lib/money';

const typed = (keys: KeypadKey[]) => keys.reduce(keypadReducer, '');

test('plain digits', () => expect(typed(['3', '2', '0'])).toBe('320'));
test('00 key appends two zeros', () => expect(typed(['5', '00'])).toBe('500'));
test('leading zeros collapse', () => {
  expect(typed(['0', '0', '5'])).toBe('5');
  expect(typed(['0', '0'])).toBe('0');
  expect(typed(['00'])).toBe('0');
  expect(typed(['00', '7'])).toBe('7');
});
test('10th digit refused (max ₹99,99,99,999)', () => {
  const nines = Array<KeypadKey>(10).fill('9');
  expect(MAX_RUPEES).toBe(999_999_999);
  expect(typed(nines)).toBe('999999999');
  expect(typed(['1', '00', '00', '00', '00'])).toBe('100000000');
  expect(typed(['1', '00', '00', '00', '00', '0'])).toBe('100000000'); // 1_000_000_000 rejected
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
