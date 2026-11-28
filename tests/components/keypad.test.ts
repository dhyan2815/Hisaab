import { keypadReducer, MAX_PAISE, type KeypadKey } from '../../src/components/keypad';
import { parseRupeesToPaise } from '../../src/lib/money';

const typed = (keys: KeypadKey[]) => keys.reduce(keypadReducer, '');

test('plain digits', () => expect(typed(['3', '2', '0'])).toBe('320'));
test('leading zeros collapse', () => {
  expect(typed(['0', '0', '5'])).toBe('5');
  expect(typed(['0', '0'])).toBe('0');
});
test('leading dot gets a zero', () => expect(typed(['.', '5'])).toBe('0.5'));
test('second dot ignored', () => expect(typed(['1', '.', '.', '2'])).toBe('1.2'));
test('third decimal ignored', () => expect(typed(['1', '.', '2', '5', '9'])).toBe('1.25'));
test('10th integer digit refused (would exceed MAX_PAISE)', () => {
  expect(typed(['9', '9', '9', '9', '9', '9', '9', '9', '9', '9'])).toBe('999999999');
  expect(typed(['9', '9', '9', '9', '9', '9', '9', '9', '9', '.', '9', '9'])).toBe('999999999.99');
  expect(parseRupeesToPaise('999999999.99')).toBe(MAX_PAISE);
});
test('back', () => {
  expect(typed(['5', 'back'])).toBe('');
  expect(typed(['back'])).toBe('');
  expect(typed(['1', '.', 'back'])).toBe('1');
});
test('zero amounts stay zero (Save disabled by parse → 0)', () => {
  expect(parseRupeesToPaise(typed(['0']))).toBe(0);
  expect(parseRupeesToPaise(typed(['0', '.', '0', '0']))).toBe(0);
});
