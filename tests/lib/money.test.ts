import { formatINR, formatSignedINR, parseRupeesToPaise } from '../../src/lib/money';

test('parseRupeesToPaise', () => {
  expect(parseRupeesToPaise('320')).toBe(32000);
  expect(parseRupeesToPaise('12.5')).toBe(1250);
  expect(parseRupeesToPaise('0.07')).toBe(7);
  expect(parseRupeesToPaise('')).toBeNull();
  expect(parseRupeesToPaise('1.2.3')).toBeNull();
  expect(parseRupeesToPaise('1.234')).toBeNull();
  expect(parseRupeesToPaise('0.1')).toBe(10);
});

test('formatINR', () => {
  expect(formatINR(10000000)).toBe('₹1,00,000.00');
  expect(formatINR(32000)).toBe('₹320.00');
});

test('formatSignedINR', () => {
  expect(formatSignedINR(32000, 'expense')).toBe('−₹320.00');
  expect(formatSignedINR(32000, 'income')).toBe('+₹320.00');
});

test('formatINRWorklet matches Intl formatINR exactly', () => {
  const { formatINRWorklet } = require('../../src/lib/money');
  for (const p of [0, 1, 7, 99, 100, 32000, 123456, 10000000, 1234567890, 99_999_999_999, -1, -500, -10000000]) {
    expect(formatINRWorklet(p)).toBe(formatINR(p));
  }
});

test('paiseToInput is the keypad string for a stored amount', () => {
  const { paiseToInput } = require('../../src/lib/money');
  expect(paiseToInput(32000)).toBe('320');
  expect(paiseToInput(1250)).toBe('12.5');
  expect(paiseToInput(7)).toBe('0.07');
  expect(paiseToInput(99_999_999_999)).toBe('999999999.99');
  expect(parseRupeesToPaise(paiseToInput(1205))).toBe(1205);
});

test('formatINRWhole: whole rupees, Indian grouping, rounds half up', () => {
  const { formatINRWhole } = require('../../src/lib/money');
  expect(formatINRWhole(10000000)).toBe('₹1,00,000');
  expect(formatINRWhole(32050)).toBe('₹321');
  expect(formatINRWhole(0)).toBe('₹0');
});
