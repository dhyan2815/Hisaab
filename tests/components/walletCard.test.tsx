import { act } from 'react';
import { createRoot } from 'test-renderer';
import { PotTabs } from '../../src/components/PotTabs';
import { TodayFlow } from '../../src/components/TodayFlow';
import { WalletCard } from '../../src/components/WalletCard';
import type { PotBalances } from '../../src/domain/balance';
import '../../src/i18n';
import { HERO_EXPENSE, WALLET } from '../../src/theme/tokens';

jest.mock('react-native-reanimated', () => jest.requireActual('../reanimatedMock').reanimatedMock());
const mockIcon = jest.fn();
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => ({ name }: { name: string }) => { mockIcon(name); return null; });
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
jest.mock('react-native-paper', () => ({ Text: jest.requireActual('react-native').Text, ThemeProvider: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  const theme = { dark: true, font: { ...f, num: f }, colors: { ink: 'ink', muted: 'muted', income: 'green', expense: 'red', primary: 'p', container2: 'grey', hairline: 'h' } };
  return { useT: () => theme, heroTheme: () => theme };
});

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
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
const pots: PotBalances = { cash: 12450, online: -14750, total: -2300, in: { cash: 87500, online: 45844 }, out: { cash: 77050, online: 62594 } };
const expanded = (nodes: Node[], label: RegExp) => nodes.find((n) => label.test(n.props.accessibilityLabel ?? ''))!.props.accessibilityState.expanded;

test('Cash and Online open and close on their own, and both can be open', async () => {
  const r = await render(<WalletCard balance={-2300} pots={pots} />);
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
  const r = await render(<WalletCard balance={-2300} pots={pots} />);
  mockIcon.mockClear();
  await r.press(/^Cash/);
  expect(mockIcon).toHaveBeenCalledWith('cash');
  expect(mockIcon).not.toHaveBeenCalledWith('bank');
});

test('each card always speaks its balance, In and Out, even while closed', async () => {
  const labels = (await render(<WalletCard balance={-2300} pots={pots} />)).nodes().map((n) => n.props.accessibilityLabel).filter(Boolean);
  expect(labels).toContain('Cash, In ₹87,500, Out ₹77,050, Balance ₹12,450');
  expect(labels).toContain('Online, In ₹45,844, Out ₹62,594, Balance −₹14,750');
});

test('an overdrawn card shows its amount in soft red on a pill that sizes to the text', async () => {
  const nodes = (await render(<WalletCard balance={-2300} pots={pots} />)).nodes();
  const flat = (n: Node) => Object.assign({}, ...[n.props.style].flat(3).filter(Boolean));
  const pill = nodes.filter((n) => flat(n).backgroundColor === WALLET.pill);
  expect(pill).toHaveLength(1); // Online only: Cash is above zero
  const text = all(pill[0]).find((n) => n.type === 'Text')!;
  expect(text.children).toEqual(['−₹14,750']);
  expect(flat(text).color).toBe(HERO_EXPENSE);
  // A flex or zero basis here would collapse the pill to an empty dot.
  expect(flat(pill[0])).not.toHaveProperty('flex');
  expect(flat(pill[0])).not.toHaveProperty('flexBasis');
});

test('an overdrawn total shows a minus like the cards do, and is spoken with it once', async () => {
  const total = (nodes: Node[]) => nodes.find((n) => n.type === 'Text' && /1,156|2,300/.test(JSON.stringify(n.children)))!;
  const textOf = (n: Node): string => (n.children ?? []).map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
  const over = total((await render(<WalletCard balance={-2300} pots={null} />)).nodes());
  expect(textOf(over)).toBe('−₹2,300');
  expect(over.props.accessibilityLabel).toBe('minus ₹2,300');
  const fine = total((await render(<WalletCard balance={1156} pots={null} />)).nodes());
  expect(textOf(fine)).toBe('₹1,156');
  expect(fine.props.accessibilityLabel).toBeUndefined();
});

test('Cash and Online tracking off: only the total', async () => {
  const labels = (await render(<WalletCard balance={500} pots={null} />)).nodes().map((n) => n.props.accessibilityLabel ?? '');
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

test('Today: In and Out are toggles, and the net keeps its sign', async () => {
  const onToggle = jest.fn();
  const r = await render(<TodayFlow caption="Today" inRupees={0} outRupees={1250} selected="expense" onToggle={onToggle} />);
  const labels = r.nodes().map((n) => n.props.accessibilityLabel).filter(Boolean);
  expect(labels).toEqual(expect.arrayContaining(['Today, Net, minus ₹1,250', 'Today, In, ₹0', 'Today, Out, ₹1,250']));
  await r.press(/, In,/);
  expect(onToggle).toHaveBeenCalledWith('income');
  expect(r.nodes().find((n) => /, Out,/.test(n.props.accessibilityLabel ?? ''))!.props.accessibilityState.selected).toBe(true);
});
