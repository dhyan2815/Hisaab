import { act } from 'react';
import { createRoot } from 'test-renderer';
import { PotSetup } from '../../src/components/PotSetup';
import i18n from '../../src/i18n';

jest.mock('react-native-reanimated', () => {
  const enter = { duration: () => undefined };
  return { ...jest.requireActual('../reanimatedMock').reanimatedMock(), withSequence: (...v: number[]) => v[v.length - 1], FadeInRight: enter, FadeInLeft: enter };
});
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => null);
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../modules/hisaab-nav-mode', () => ({ getNavigationMode: () => 0 }));
jest.mock('react-native-paper', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    Text,
    Button: ({ children, onPress }: any) => <Pressable accessibilityLabel={children} onPress={onPress}><Text>{children}</Text></Pressable>,
    IconButton: ({ accessibilityLabel, onPress }: any) => <Pressable accessibilityLabel={accessibilityLabel} onPress={onPress} />,
  };
});
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  return { useT: () => ({ dark: true, font: { ...f, num: f }, colors: { ink: 'ink', muted: 'm', primary: 'p', onPrimary: 'op', expense: 'red', income: 'green' } }) };
});
jest.setTimeout(20000);

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const textOf = (n: Node | string): string => (typeof n === 'string' ? n : (n.children ?? []).map(textOf).join(''));

const open = async (current: { cash: number; online: number } | null, online = ['UPI', 'Debit Card'], onHome = true) => {
  const onSave = jest.fn();
  const onDismiss = jest.fn();
  const root = createRoot();
  const modes = { online, cash: ['Cash'] };
  await act(async () => { root.render(<PotSetup visible onHome={onHome} current={current} modes={modes} onSave={onSave} onDismiss={onDismiss} />); });
  const tree = () => root.container.toJSON() as Node;
  const event = { stopPropagation() {}, preventDefault() {}, nativeEvent: {} };
  return {
    onSave, onDismiss,
    text: () => textOf(tree()),
    amount: () => textOf(all(tree()).find((n) => n.props.testID === 'pot-amount')!),
    press: async (label: string) => {
      const hit = all(tree()).find((n) => n.props.accessibilityLabel === label && n.props.onClick)!;
      await act(async () => { hit.props.onClick(event); });
    },
    // Keys act on touch-down, which the renderer has no gesture for, so call the pad's handler.
    keys: async (...ks: string[]) => { for (const k of ks) await act(async () => { mockKey(k); }); },
  };
};
let mockKey: (k: string) => void;
jest.mock('../../src/components/AmountKeypad', () => ({ Keypad: ({ onKey }: { onKey: (k: string) => void }) => { mockKey = onKey; return null; } }));

test('Online first, then Cash; saves both typed amounts', async () => {
  const s = await open({ online: 13760, cash: 700 });
  expect(s.text()).toContain('How much is in your bank right now?');
  expect(s.text()).toContain('UPI');
  expect(s.text()).toContain('Home shows now₹13,760');
  expect(s.amount()).toBe('₹13,760');
  await s.keys('back', '5');
  expect(s.amount()).toBe('₹13,765');
  expect(s.text()).toContain('Home shows now₹13,760'); // still what Home says, to compare with
  await s.press('Next: Cash');
  expect(s.text()).toContain('How much cash do you have right now?');
  await s.keys('back', 'back', 'back', '9', '00');
  expect(s.text()).toContain('Balance on Home₹14,665');
  await s.press('Save');
  expect(s.onSave).toHaveBeenCalledWith({ online: 13765, cash: 900 });
});

test('an amount left alone, or typed back to the same, is not reported as changed', async () => {
  const s = await open({ online: 13760, cash: 700 });
  await s.keys('back', '0');
  await s.press('Next: Cash');
  await s.press('Save');
  expect(s.onSave).toHaveBeenCalledWith({ online: null, cash: null });
});

test('Back: from Cash to Online keeps the amount; from Online leaves without saving', async () => {
  const s = await open({ online: 100, cash: 700 });
  await s.keys('0');
  await s.press('Next: Cash');
  await s.press('Back');
  expect(s.amount()).toBe('₹1,000');
  expect(s.onDismiss).not.toHaveBeenCalled();
  await s.press('Back');
  expect(s.onDismiss).toHaveBeenCalled();
  expect(s.onSave).not.toHaveBeenCalled();
});

test('overdrawn: shown with a minus, kept if left alone, replaced by the first digit', async () => {
  const s = await open({ online: -1450, cash: 700 });
  expect(s.amount()).toBe('−₹1,450');
  await s.press('Next: Cash');
  expect(s.text()).toContain('Balance on Home−₹750');
  await s.press('Back');
  await s.keys('5');
  expect(s.amount()).toBe('₹5');
});

test('never set up: starts at ₹0 with nothing to compare; zero can be saved', async () => {
  const s = await open(null);
  expect(s.amount()).toBe('₹0');
  expect(s.text()).not.toContain('Home shows now');
  await s.press('Next: Cash');
  await s.keys('5', '0');
  await s.press('Save');
  expect(s.onSave).toHaveBeenCalledWith({ online: null, cash: 50 });
});

test('switching the split on: last amounts are filled in, but Home does not show them yet', async () => {
  const s = await open({ online: 13760, cash: 700 }, ['UPI'], false);
  expect(s.amount()).toBe('₹13,760');
  expect(s.text()).not.toContain('Home shows now');
});

test('many payment modes: each name once, and only the first few', async () => {
  const s = await open(null, ['UPI', 'UPI', 'A', 'B', 'C', 'D', 'E', 'F']);
  expect(s.text()).toContain('Counts here:UPIABCD+2');
});

test('Gujarati', async () => {
  await i18n.changeLanguage('gu');
  const s = await open({ online: 13760, cash: 700 });
  expect(s.text()).toContain('અત્યારે બેંકમાં કેટલા છે?');
  await i18n.changeLanguage('en');
});
