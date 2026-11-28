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
