import { act } from 'react';
import { createRoot } from 'test-renderer';
import { MonthPicker } from '../../src/components/MonthPicker';
import '../../src/i18n';

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('../reanimatedMock').reanimatedMock(), FadeIn: { duration: () => undefined } }));
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => null);
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
jest.mock('react-native-paper', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    Text,
    IconButton: ({ accessibilityLabel, onPress }: any) => <Pressable accessibilityLabel={accessibilityLabel} onPress={onPress} />,
    TouchableRipple: ({ borderless, ...p }: any) => <Pressable {...p} />,
  };
});
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  return { useT: () => ({ dark: true, font: { ...f, num: f }, colors: { ink: 'i', muted: 'm', primary: 'p', onPrimary: 'op', surface: 's', hairline: 'h' } }) };
});

// The first render on a cold cache compiles Modal, which alone can pass the default 5 s.
jest.setTimeout(20000);

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const render = async (onChange: (m: string) => void) => {
  const root = createRoot();
  await act(async () => { root.render(<MonthPicker month="2026-08" onChange={onChange} />); });
  const find = (label: string) => all(root.container.toJSON() as Node).find((n) => n.props.accessibilityLabel === label && n.props.onClick);
  return { find, press: async (label: string) => {
    await act(async () => { find(label)!.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
  } };
};

test('tapping the month opens a grid; picking a month in another year reports it and closes', async () => {
  const onChange = jest.fn();
  const r = await render(onChange);
  expect(r.find('March 2026')).toBeUndefined();
  await r.press('August 2026, choose month');
  await r.press('Previous year');
  await r.press('March 2025');
  expect(onChange).toHaveBeenCalledWith('2025-03');
  expect(r.find('March 2025')).toBeUndefined();
});

test('tapping outside closes it, and picking the shown month changes nothing', async () => {
  const onChange = jest.fn();
  const r = await render(onChange);
  await r.press('August 2026, choose month');
  await r.press('Close');
  expect(r.find('March 2026')).toBeUndefined();
  await r.press('August 2026, choose month');
  await r.press('August 2026');
  expect(onChange).not.toHaveBeenCalled();
});
