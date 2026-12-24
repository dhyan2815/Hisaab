import { act } from 'react';
import { createRoot } from 'test-renderer';
import { BalanceForm } from '../../src/components/BalanceForm';
import '../../src/i18n';

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('../reanimatedMock').reanimatedMock(), withSequence: (...v: number[]) => v[v.length - 1] }));
jest.mock('react-native-paper', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return { Text, Button: ({ children, onPress, disabled }: any) => <Pressable accessibilityLabel={children} disabled={disabled} onPress={onPress}><Text>{children}</Text></Pressable> };
});
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  return { useT: () => ({ font: { ...f, num: f }, colors: { ink: 'i', muted: 'm', primary: 'p', onPrimary: 'op' } }) };
});
let mockKey: (k: string) => void;
jest.mock('../../src/components/AmountKeypad', () => ({ Keypad: ({ onKey }: { onKey: (k: string) => void }) => { mockKey = onKey; return null; } }));
let mockDate: (d: Date) => void;
jest.mock('../../src/components/DateTimeButton', () => ({ DateTimeButton: ({ onChange }: { onChange: (d: Date) => void }) => { mockDate = onChange; return null; } }));

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const textOf = (n: Node | string): string => (typeof n === 'string' ? n : (n.children ?? []).map(textOf).join(''));

const open = async (initialRupees: number) => {
  const onSave = jest.fn();
  const root = createRoot();
  await act(async () => { root.render(<BalanceForm initialRupees={initialRupees} initialDate="2026-12-24" onSave={onSave} saveLabel="Save" onCancel={() => {}} />); });
  const tree = () => root.container.toJSON() as Node;
  return {
    onSave,
    text: () => textOf(tree()),
    keys: async (...ks: string[]) => { for (const k of ks) await act(async () => { mockKey(k); }); },
    date: async (d: Date) => { await act(async () => { mockDate(d); }); },
    save: async () => {
      const hit = all(tree()).find((n) => n.props.accessibilityLabel === 'Save' && n.props.onClick)!;
      await act(async () => { hit.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
    },
  };
};

test('a starting amount below zero is shown and saved as it is until a key is pressed', async () => {
  const f = await open(-43590);
  expect(f.text()).toContain('−₹43,590');
  await f.date(new Date('2026-12-01T06:30:00Z')); // changing only the date keeps it too
  await f.save();
  expect(f.onSave).toHaveBeenCalledWith(-43590, '2026-12-01');
});

test('the first digit replaces an amount below zero; ⌫ clears it to ₹0', async () => {
  const typed = await open(-43590);
  await typed.keys('5', '00');
  expect(typed.text()).toContain('₹500');
  await typed.save();
  expect(typed.onSave).toHaveBeenCalledWith(500, '2026-12-24');

  const cleared = await open(-43590);
  await cleared.keys('back');
  await cleared.save();
  expect(cleared.onSave).toHaveBeenCalledWith(0, '2026-12-24');
});

test('a positive amount is still edited digit by digit', async () => {
  const f = await open(4700);
  await f.keys('back', '5');
  await f.save();
  expect(f.onSave).toHaveBeenCalledWith(4705, '2026-12-24');
});
