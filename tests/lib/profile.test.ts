import { initials } from '../../src/lib/profile';

test('initials: first letters of the first two words, in any script', () => {
  expect(initials('Aarav Shah')).toBe('AS');
  expect(initials('  aarav   kumar shah ')).toBe('AK');
  expect(initials('Aarav')).toBe('A');
  expect(initials('આરવ શાહ')).toBe('આશ');
  expect(initials('😀 Shah')).toBe('😀S'); // a whole character, not half of one
  expect(initials('')).toBe('');
});
