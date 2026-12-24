import { formatBalance, formatINR, formatINRWhole, formatINRWorklet, formatSignedINR, groupInput, parseRupees, rupeesToInput, shortRupees } from '../../src/lib/money';

test('parseRupees: whole rupees only', () => {
  expect(parseRupees('320')).toBe(320);
  expect(parseRupees('0')).toBe(0);
  expect(parseRupees('')).toBeNull();
  expect(parseRupees('12.5')).toBeNull();
  expect(parseRupees('12.')).toBeNull();
  expect(parseRupees('1,000')).toBeNull();
  expect(parseRupees('-5')).toBeNull();
});

test('formatINR: no decimals', () => {
  expect(formatINR(100000)).toBe('₹1,00,000');
  expect(formatINR(320)).toBe('₹320');
  expect(formatINR(0)).toBe('₹0');
});

test('formatSignedINR', () => {
  expect(formatSignedINR(320, 'expense')).toBe('−₹320');
  expect(formatSignedINR(320, 'income')).toBe('+₹320');
});

test('formatINRWorklet matches Intl formatINR exactly', () => {
  for (const r of [0, 1, 7, 99, 100, 320, 1234, 100000, 12345678, 9_999_999_999, -1, -500, -100000]) {
    expect(formatINRWorklet(r)).toBe(formatINR(r));
  }
});

test('rupeesToInput round-trips through parseRupees', () => {
  expect(rupeesToInput(320)).toBe('320');
  expect(parseRupees(rupeesToInput(9_999_999_999))).toBe(9_999_999_999);
});

test('formatINRWhole and groupInput', () => {
  expect(formatINRWhole(100000)).toBe('₹1,00,000');
  expect(groupInput('124000')).toBe('1,24,000');
  expect(groupInput('')).toBe('0');
});

test('shortRupees keeps amounts under 1 lakh whole, then counts lakhs or crores', () => {
  expect(shortRupees(99_999)).toEqual({ rupees: 99_999, unit: null, more: false });
  expect(shortRupees(100_000)).toEqual({ rupees: 1, unit: 'lakh', more: false });
  expect(shortRupees(10_001_000)).toEqual({ rupees: 1, unit: 'crore', more: true });
  expect(shortRupees(999_999_999)).toEqual({ rupees: 99, unit: 'crore', more: true });
});

test('formatBalance: a minus only below zero', () => {
  expect([-1450, 0, 1450].map(formatBalance)).toEqual(['−₹1,450', '₹0', '₹1,450']);
});
