import { buildTheme, heroTheme } from '../../src/theme/theme';

test('money colours come from the Midnight Ledger palette', () => {
  expect(buildTheme(false).colors).toMatchObject({ expense: '#D21C45', income: '#00774B', background: '#F4F5F7' });
  expect(buildTheme(true).colors).toMatchObject({ expense: '#FF5C7A', income: '#3EE6A0', background: '#07080B' });
});

test('text font follows the language, amounts stay Inter Tight', () => {
  const gu = buildTheme(true, 'gu');
  expect(gu.fonts.bodyLarge.fontFamily).toBe('MuktaVaani_400Regular');
  expect(gu.font.num.semibold).toBe('InterTight_600SemiBold');
  expect(buildTheme(true, 'en').fonts.titleMedium.fontFamily).toBe('InterTight_600SemiBold');
});

test('Home balance card: indigo in both themes, light text, soft red for expense', () => {
  // `onSurface` is what Paper's Text uses when no colour is given.
  const inside = { ink: '#F2F4F8', onSurface: '#F2F4F8', muted: '#C9D0FF', income: '#3EE6A0', expense: '#FF8AA0' };
  // `ground` is the card itself: FlowBar draws its divider in it.
  expect(heroTheme(buildTheme(true)).colors).toMatchObject({ ...inside, ground: '#1B2050' });
  expect(heroTheme(buildTheme(false)).colors).toMatchObject({ ...inside, ground: '#101C8C' });
  expect(heroTheme(buildTheme(true, 'gu')).font.semibold).toBe('MuktaVaani_600SemiBold');
});

import { avatarColors } from '../../src/ui/avatar';
test('avatar tint', () => {
  expect(avatarColors('#E53935', false)).toEqual({ bg: 'rgba(229,57,53,0.12)', fg: '#E53935' });
  expect(avatarColors('#E53935', true).bg).toBe('rgba(229,57,53,0.16)');
});

import { mixHex } from '../../src/ui/avatar';
test('mixHex', () => {
  expect(mixHex('#FF0000', '#000000', 0.5)).toBe('#800000');
  expect(mixHex('#FF5C7A', '#111318', 0)).toBe('#111318');
});

test('default text has no fixed lineHeight, so big amounts are not clipped', () => {
  const d = buildTheme(true).fonts.default as Record<string, unknown>;
  expect(d.lineHeight).toBeUndefined();
  expect(d.fontFamily).toBe('InterTight_400Regular');
});
