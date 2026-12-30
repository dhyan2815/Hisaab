import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot } from 'test-renderer';
import { CalendarDay } from '../../src/components/CalendarDay';
import i18n from '../../src/i18n';

const mockPush = jest.fn();
let mockLabel = '';
let mockPress = () => {};
let mockIcons = 0;
const mockTexts: ReactNode[] = [];
jest.mock('expo-router', () => ({ router: { push: (href: unknown) => mockPush(href) } }));
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => { mockIcons++; return null; });
jest.mock('react-native-paper', () => ({
  ...jest.requireActual('react-native-paper'),
  Text: ({ children }: { children: ReactNode }) => { mockTexts.push(children); return null; },
  TouchableRipple: ({ accessibilityLabel, onPress }: { accessibilityLabel: string; onPress: () => void }) => {
    mockLabel = accessibilityLabel; mockPress = onPress; return null;
  },
}));
jest.mock('../../src/theme/theme', () => {
  const { colors } = jest.requireActual('../../src/theme/theme').buildTheme(true);
  return { useT: () => ({ colors, font: { num: {} }, dark: true }) };
});

const show = async (p: Partial<ComponentProps<typeof CalendarDay>>) => {
  mockIcons = 0; mockTexts.length = 0;
  await act(async () => {
    createRoot().render(<CalendarDay date="2026-12-15" inRupees={0} outRupees={0} tier={0} incomes={0} expenses={0} isToday={false} isFuture={false} {...p} />);
  });
};
beforeAll(() => i18n.changeLanguage('en'));

test('a day shows its number and a badge, never an amount; the label says the rest', async () => {
  await show({ inRupees: 15950, outRupees: 980, tier: 2, incomes: 3, expenses: 1 });
  expect(mockTexts).toEqual([15]);
  expect(mockIcons).toBe(1);
  expect(mockLabel.replace(/\u00a0/g, ' ')).toBe('Tue 15 Dec, Spent ₹980, Earned ₹15,950, 4 entries');
  mockPress();
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/day/[date]', params: { date: '2026-12-15' } });
});

test('no badge without income, and a plain label for an empty today', async () => {
  await show({ outRupees: 60, tier: 1, expenses: 2 });
  expect(mockIcons).toBe(0);
  await show({ isToday: true });
  expect(mockLabel).toBe('Tue 15 Dec, today');
});
