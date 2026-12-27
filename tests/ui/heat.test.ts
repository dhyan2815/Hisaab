import { buildTheme } from '../../src/theme/theme';
import { HEAT, heatFill, heatText } from '../../src/ui/heat';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

test.each([['light', false], ['dark', true]] as const)('calendar text is readable on every heat step (%s)', (_name, dark) => {
  const { colors } = buildTheme(dark);
  for (const shade of HEAT) {
    for (const color of [colors.income, colors.expense, colors.primary]) {
      expect(contrast(heatText(colors, color, shade), heatFill(colors, shade))).toBeGreaterThanOrEqual(4.5);
    }
  }
});
