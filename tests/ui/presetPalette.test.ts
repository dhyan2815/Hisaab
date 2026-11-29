import { MODE_PRESETS, EXPENSE_PRESETS, INCOME_PRESETS } from '../../src/db/seed';
import { avatarColors } from '../../src/ui/avatar';
import { ALL_ICONS, collapsedItems, FIRST_ICONS, ICON_GROUPS, LEGACY_SWATCHES, SWATCHES } from '../../src/ui/presetPalette';
import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json';

const OLD_ICONS = [
  'silverware-fork-knife', 'food', 'coffee', 'cart', 'basket', 'gas-station', 'bus', 'train', 'car', 'motorbike',
  'airplane', 'taxi', 'home', 'lightbulb', 'water', 'flash', 'wifi', 'cellphone', 'television', 'shopping',
  'tshirt-crew', 'medical-bag', 'pill', 'dumbbell', 'school', 'book-open-variant', 'movie-open', 'music', 'gamepad-variant', 'bank',
  'gift', 'heart', 'paw', 'baby-carriage', 'face-woman-shimmer', 'hammer-wrench', 'briefcase', 'store', 'laptop', 'cash',
  'credit-card', 'wallet', 'qrcode', 'piggy-bank', 'percent', 'dots-horizontal',
];
const OLD_SWATCHES = ['#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#3949AB', '#1E88E5', '#00ACC1', '#00897B', '#43A047', '#FDD835', '#FB8C00', '#6D4C41'];

describe('collapsedItems', () => {
  const all = Array.from({ length: 20 }, (_, i) => i + 1);
  it('first 10 when the pick is among them or absent', () => {
    expect(collapsedItems(all, 3)).toEqual(all.slice(0, 10));
    expect(collapsedItems(all, undefined)).toEqual(all.slice(0, 10));
  });
  it('a pick beyond the 10th takes slot 10, so it is always visible', () => {
    expect(collapsedItems(all, 15)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 15]);
  });
  it('short lists come back whole', () => {
    expect(collapsedItems([1, 2], 2)).toEqual([1, 2]);
  });
});

describe('sets', () => {
  it('keeps every current icon and swatch (rows store them), the 12 old swatches first, no duplicates', () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(OLD_ICONS));
    expect(SWATCHES.slice(0, 12)).toEqual(OLD_SWATCHES);
    expect(new Set(ALL_ICONS).size).toBe(ALL_ICONS.length);
    expect(new Set(SWATCHES).size).toBe(SWATCHES.length);
  });
  it('~24 colours and 80–100 icons, every icon a real glyph, preset icons included', () => {
    expect(SWATCHES.length).toBe(24);
    expect(ALL_ICONS.length).toBeGreaterThanOrEqual(80);
    expect(ALL_ICONS.length).toBeLessThanOrEqual(100);
    for (const i of ALL_ICONS) expect(glyphs).toHaveProperty([i]);
    const presetIcons: string[] = [...EXPENSE_PRESETS, ...INCOME_PRESETS, ...MODE_PRESETS].map((p) => p[2]);
    expect(ALL_ICONS).toEqual(expect.arrayContaining(presetIcons));
    expect(ICON_GROUPS.map((g) => g.group)).toEqual(['food', 'transport', 'home', 'health', 'shopping', 'money', 'other']);
  });
  it('FIRST_ICONS: 10 per kind, all inside the set', () => {
    for (const k of ['expense', 'income', 'paymentMode'] as const) {
      expect(FIRST_ICONS[k]).toHaveLength(10);
      expect(ALL_ICONS).toEqual(expect.arrayContaining([...FIRST_ICONS[k]]));
    }
  });
  it('every new swatch has avatar contrast >= 3 in light and dark', () => {
    const rgb = (s: string) => (s.startsWith('#')
      ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
      : s.replace(/[^\d.,]/g, '').split(',').map(Number));
    const lum = (c: number[]) => {
      const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const over = (rgba: string, surface: string) => {
      const [r, g, b, a] = rgb(rgba);
      const s = rgb(surface);
      return [r, g, b].map((c, i) => c * a + s[i] * (1 - a));
    };
    for (const hex of SWATCHES.filter((h) => !LEGACY_SWATCHES.includes(h))) {
      for (const [dark, surface] of [[false, '#FFFFFF'], [true, '#111318']] as const) {
        const { bg, fg } = avatarColors(hex, dark);
        expect([hex, dark, ratio(rgb(fg), over(bg, surface)) >= 3]).toEqual([hex, dark, true]);
      }
    }
  });
});
