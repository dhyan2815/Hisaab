import { act } from 'react';
import { createRoot } from 'test-renderer';
import { PotTabs } from '../../src/components/PotTabs';
import { TodayFlow } from '../../src/components/TodayFlow';
import { WalletCard } from '../../src/components/WalletCard';
import type { PotBalances } from '../../src/domain/balance';
import '../../src/i18n';
import { WALLET } from '../../src/theme/tokens';

jest.mock('react-native-reanimated', () => jest.requireActual('../reanimatedMock').reanimatedMock());
const mockIcon = jest.fn();
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => ({ name }: { name: string }) => { mockIcon(name); return null; });
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View, Circle: View, Defs: View, LinearGradient: View, Mask: View, Path: View, Rect: View, Stop: View };
});
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
// Like the real one, Paper's Text paints itself a default colour, even nested inside a coloured amount.
jest.mock('react-native-paper', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Text: ({ style, ...p }: any) => <Text {...p} style={[{ color: 'paper-default' }, style]} />,
    ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  };
});
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  const theme = { dark: true, font: { ...f, num: f }, colors: { ink: 'ink', muted: 'muted', income: 'green', expense: 'red', primary: 'p', container2: 'grey', hairline: 'h' } };
  return { useT: () => theme, heroTheme: () => theme };
});

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const textOf = (n: Node): string => (n.children ?? []).map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const render = async (el: React.ReactElement) => {
  const root = createRoot();
  await act(async () => { root.render(el); });
  const nodes = () => all(root.container.toJSON() as Node);
  return { nodes, press: async (label: RegExp) => {
    const hit = nodes().find((n) => label.test(n.props.accessibilityLabel ?? '') && n.props.onClick)!;
    await act(async () => { hit.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
  } };
};
const trend = [900, 1200, 700, 1000];
const pots: PotBalances = { cash: 12450, online: -14750, total: -2300, in: { cash: 87500, online: 45844 }, out: { cash: 77050, online: 62594 } };
const expanded = (nodes: Node[], label: RegExp) => nodes.find((n) => label.test(n.props.accessibilityLabel ?? ''))!.props.accessibilityState.expanded;

test('Cash and Online open and close on their own, and both can be open', async () => {
  const r = await render(<WalletCard balance={-2300} trend={trend} pots={pots} />);
  const state = () => [expanded(r.nodes(), /^Cash/), expanded(r.nodes(), /^Online/)];
  expect(state()).toEqual([false, false]);
  await r.press(/^Cash/);
  expect(state()).toEqual([true, false]);
  await r.press(/^Online/);
  expect(state()).toEqual([true, true]);
  await r.press(/^Cash/);
  expect(state()).toEqual([false, true]);
});

test('opening one card does not re-render the other', async () => {
  const r = await render(<WalletCard balance={-2300} trend={trend} pots={pots} />);
  mockIcon.mockClear();
  await r.press(/^Cash/);
  expect(mockIcon).toHaveBeenCalledWith('cash');
  expect(mockIcon).not.toHaveBeenCalledWith('bank');
});

test('each card always speaks its balance, In and Out, even while closed', async () => {
  const labels = (await render(<WalletCard balance={-2300} trend={trend} pots={pots} />)).nodes().map((n) => n.props.accessibilityLabel).filter(Boolean);
  expect(labels).toContain('Cash, In ₹87,500, Out ₹77,050, Balance ₹12,450');
  expect(labels).toContain('Online, In ₹45,844, Out ₹62,594, Balance −₹14,750');
});

test('card amounts carry sign and colour: green above zero, red below, plain at zero', async () => {
  const flat = (n: Node) => Object.assign({}, ...[n.props.style].flat(3).filter(Boolean));
  const amount = async (cash: number, shown: string) => {
    const nodes = (await render(<WalletCard balance={0} trend={trend} pots={{ ...pots, cash }} />)).nodes();
    const text = nodes.find((n) => n.type === 'Text' && textOf(n) === shown)!;
    expect(nodes.some((n) => flat(n).backgroundColor === WALLET.strip && textOf(n) === shown)).toBe(true);
    for (const part of all(text)) expect(flat(part).color).not.toBe('paper-default'); // the sign too
    return flat(text).color;
  };
  expect(await amount(12450, '+₹12,450')).toBe(WALLET.income);
  expect(await amount(-12450, '−₹12,450')).toBe(WALLET.expense);
  expect(await amount(0, '₹0')).toBe(WALLET.ink);
});

test('an overdrawn total shows a minus like the cards do, and is spoken with it once', async () => {
  const total = (nodes: Node[]) => nodes.find((n) => n.type === 'Text' && /1,156|2,300/.test(JSON.stringify(n.children)))!;
  const over = total((await render(<WalletCard balance={-2300} trend={trend} pots={null} />)).nodes());
  expect(textOf(over)).toBe('−₹2,300');
  expect(over.props.accessibilityLabel).toBe('minus ₹2,300');
  const fine = total((await render(<WalletCard balance={1156} trend={trend} pots={null} />)).nodes());
  expect(textOf(fine)).toBe('₹1,156');
  expect(fine.props.accessibilityLabel).toBeUndefined();
});

test('a clear gap follows every sign: Cash, Online and an overdrawn total', async () => {
  const nodes = (await render(<WalletCard balance={-2300} trend={trend} pots={pots} />)).nodes();
  const signs = nodes.filter((n) => n.type === 'Text' && /^[+−]$/.test(textOf(n)));
  expect(signs.map(textOf)).toEqual(['−', '+', '−']); // Online, Cash, Balance
  for (const s of signs) expect(Object.assign({}, ...[s.props.style].flat(3).filter(Boolean)).letterSpacing).toBe(3);
});

const style = (n: Node) => Object.assign({}, ...[n.props.style].flat(3).filter(Boolean));
/** The card with its line laid out 320 dp wide. */
const withLine = async (el: React.ReactElement) => {
  const r = await render(el);
  const box = r.nodes().find((n) => n.props.testID === 'trend')!;
  await act(async () => { box.props.onLayout({ nativeEvent: { layout: { width: 320, height: 52 } } }); });
  const nodes = r.nodes();
  const root = nodes.find((n) => n.props.testID === 'trend')!;
  return { nodes, root, line: all(root).find((n) => n.props.testID === 'trend-line')! };
};
const numbers = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

test('the amount sits on the Balance row, tracking on or off', async () => {
  for (const p of [pots, null]) {
    const nodes = (await render(<WalletCard balance={1156} trend={trend} pots={p} />)).nodes();
    const row = nodes.find((n) => style(n).flexDirection === 'row' && textOf(n) === 'Balance₹1,156');
    expect(row).toBeDefined();
    expect(nodes.filter((n) => n.type === 'Text' && textOf(n) === '₹')).toHaveLength(1); // the amount's own; no faint ₹ behind
  }
});

test('the total has its own icon, a wallet, tracking on or off', async () => {
  for (const p of [pots, null]) {
    mockIcon.mockClear();
    await render(<WalletCard balance={1156} trend={trend} pots={p} />);
    expect(mockIcon.mock.calls.filter(([name]) => name === 'wallet')).toHaveLength(1);
  }
});

test('the line starts at the left edge, ends at the dot, and stays inside its box', async () => {
  const { root, line } = await withLine(<WalletCard balance={1000} trend={trend} pots={pots} />);
  const n = numbers(line.props.d);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  expect([xs[0], xs[xs.length - 1]]).toEqual([0, 300]);
  expect([Math.min(...ys), Math.max(...ys)]).toEqual([8, 43]); // highest and lowest balance, never beyond
  expect(root.props['aria-hidden'] ?? root.props.accessibilityElementsHidden).toBe(true);
  expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
});

test('a month with no movement draws a flat line', async () => {
  const { line } = await withLine(<WalletCard balance={500} trend={Array(30).fill(500)} pots={null} />);
  const ys = numbers(line.props.d).filter((_, i) => i % 2 === 1);
  expect(line.props.d).not.toContain('NaN');
  expect(new Set(ys).size).toBe(1);
});

test('small changes stay small: the height covers at least 10% of the latest balance, centred', async () => {
  const heights = async (values: number[]) => {
    const { line } = await withLine(<WalletCard balance={values[values.length - 1]} trend={values} pots={null} />);
    const ys = numbers(line.props.d).filter((_, i) => i % 2 === 1);
    return [Math.min(...ys), Math.max(...ys)];
  };
  // ₹1,000 of a ₹10,000 span (10% of ₹1,00,000): a tenth of the 35 dp, around the middle (25.5).
  expect(await heights([99000, 100000])).toEqual([23.8, 27.3]);
  expect(await heights([-99000, -100000])).toEqual([23.8, 27.3]);
  expect(await heights([80000, 100000])).toEqual([8, 43]); // more than 10%: the full height
  expect(await heights([500, 500])).toEqual([25.5, 25.5]);
  expect(await heights([0, 0])).toEqual([25.5, 25.5]);
});

test('the line is red only while overdrawn', async () => {
  expect((await withLine(<WalletCard balance={-2300} trend={trend} pots={pots} />)).line.props.stroke).toBe('red');
  expect((await withLine(<WalletCard balance={0} trend={trend} pots={pots} />)).line.props.stroke).toBe('muted');
});

test('Cash and Online tracking off: only the total', async () => {
  const labels = (await render(<WalletCard balance={500} trend={trend} pots={null} />)).nodes().map((n) => n.props.accessibilityLabel ?? '');
  expect(labels.some((l) => /^(Cash|Online)/.test(l))).toBe(false);
});

test('tabs mark the chosen one and report only a change', async () => {
  const onChange = jest.fn();
  const r = await render(<PotTabs value="cash" onChange={onChange} />);
  const on = r.nodes().filter((n) => n.props.accessibilityRole === 'radio').map((n) => [n.props.accessibilityLabel, n.props.accessibilityState.checked]);
  expect(on).toEqual([['All', false], ['Cash', true], ['Online', false]]);
  await r.press(/^Cash$/);
  expect(onChange).not.toHaveBeenCalled();
  await r.press(/^Online$/);
  expect(onChange).toHaveBeenCalledWith('online');
});

test('Today: In and Out are toggles; the net shows no sign but still speaks it', async () => {
  const onToggle = jest.fn();
  const r = await render(<TodayFlow caption="Today" inRupees={0} outRupees={1250} selected="expense" onToggle={onToggle} />);
  const labels = r.nodes().map((n) => n.props.accessibilityLabel).filter(Boolean);
  expect(labels).toEqual(expect.arrayContaining(['Today, Net, minus ₹1,250', 'Today, In, ₹0', 'Today, Out, ₹1,250']));
  expect(JSON.stringify(r.nodes()[0])).not.toMatch(/[−+]₹/);
  await r.press(/, In,/);
  expect(onToggle).toHaveBeenCalledWith('income');
  expect(r.nodes().find((n) => /, Out,/.test(n.props.accessibilityLabel ?? ''))!.props.accessibilityState.selected).toBe(true);
});
