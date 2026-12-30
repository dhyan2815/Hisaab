import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer';
import '../../src/i18n';
import { barStore, labelBox } from '../../src/ui/barScroll';
import { TabBar } from '../../src/ui/TabBar';

let mockPath = '/';
let mockKeyboard = 0;
let mockReduce = false;
let mockBottom = 0;
const mockOpen = jest.fn();
const mockTiming = jest.fn();
jest.mock('react-native-reanimated', () => jest.requireActual('../reanimatedMock').reanimatedMock({ reduce: () => mockReduce, onTiming: (to: number) => mockTiming(to) }));
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => null);
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
jest.mock('react-native-paper', () => ({ Text: jest.requireActual('react-native').Text }));
jest.mock('../../src/components/AddSheet', () => ({ useAddSheet: () => ({ openAddSheet: mockOpen }) }));
jest.mock('../../src/ui/keyboard', () => ({ useKeyboardInset: () => mockKeyboard }));
jest.mock('../../src/ui/useBottomInset', () => ({ useBottomInset: () => mockBottom }));
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  return { useT: () => ({ dark: true, font: { ...f, num: f }, colors: { background: 'bg', surface: 'surface' } }) };
});

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const NAMES = ['index', 'calendar', 'add', 'reports', 'settings', 'search', 'day/[date]', 'settings/budgets'];
const navigateToTab = jest.fn();
const roots: ReturnType<typeof createRoot>[] = [];
afterEach(async () => { await act(async () => { roots.splice(0).forEach((r) => r.unmount()); }); });
const open = async (focused: string, path: string) => {
  mockPath = path;
  const props = {
    state: { index: NAMES.indexOf(focused), routes: NAMES.map((name) => ({ name, key: `k-${name}` })) },
    emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab, descriptors: {}, insets: {},
  } as never;
  const root = createRoot();
  roots.push(root);
  await act(async () => { root.render(<TabBar {...(props as object as React.ComponentProps<typeof TabBar>)} />); });
  const nodes = () => all(root.container.toJSON() as Node);
  return {
    nodes,
    selected: () => nodes().filter((n) => n.props.accessibilityState?.selected).map((n) => n.props.accessibilityLabel),
    press: async (label: string) => {
      const hit = nodes().find((n) => n.props.accessibilityLabel === label && n.props.onClick)!;
      await act(async () => { hit.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
    },
  };
};
beforeEach(() => { mockKeyboard = 0; mockBottom = 0; mockReduce = false; jest.clearAllMocks(); barStore.reset(); });

test('four tabs with Add in the center, and only the open tab selected', async () => {
  const bar = await open('index', '/');
  expect(bar.nodes().filter((n) => n.props.onClick).map((n) => n.props.accessibilityLabel)).toEqual(['Home', 'Calendar', 'Add', 'Reports', 'Settings']);
  expect(bar.selected()).toEqual(['Home']);
});

test('a sub-page keeps its own tab selected; Search has none', async () => {
  expect((await open('day/[date]', '/day/2026-12-10')).selected()).toEqual(['Calendar']);
  expect((await open('settings/budgets', '/settings/budgets')).selected()).toEqual(['Settings']);
  expect((await open('search', '/search')).selected()).toEqual([]);
});

test('a tab opens its page, also from its own sub-page; the open one does nothing', async () => {
  const bar = await open('settings/budgets', '/settings/budgets');
  await bar.press('Settings');
  expect(navigateToTab).toHaveBeenCalledWith('k-settings');
  navigateToTab.mockClear();
  await (await open('index', '/')).press('Home');
  expect(navigateToTab).not.toHaveBeenCalled();
});

test('Add fills in the date on a day page, and nothing elsewhere or on a bad link', async () => {
  await (await open('day/[date]', '/day/2026-12-10')).press('Add');
  const { occurredAt } = mockOpen.mock.calls[0][0];
  // The IST day, on a device set to UTC.
  expect(new Date(occurredAt.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10)).toBe('2026-12-10');
  await (await open('index', '/')).press('Add');
  await (await open('day/[date]', '/day/abc')).press('Add');
  expect(mockOpen.mock.calls.slice(1)).toEqual([[undefined], [undefined]]);
});

test('gone while the keyboard is open', async () => {
  mockKeyboard = 300;
  expect((await open('search', '/search')).nodes().filter((n) => n.props?.onClick)).toEqual([]);
});

const LIST = {};
const shrink = () => act(async () => { barStore.scrolled(LIST, 0, 2000, 600); barStore.scrolled(LIST, 300, 2000, 600); });
test('shrinks with the page', async () => {
  await open('index', '/');
  mockTiming.mockClear();
  await shrink();
  expect(mockTiming).toHaveBeenCalledWith(1);
});
test('with reduce motion it stays full', async () => {
  mockReduce = true;
  await open('index', '/');
  mockTiming.mockClear();
  await shrink();
  expect(mockTiming).not.toHaveBeenCalled();
});

const flat = (n: Node) => Object.assign({}, ...[n.props.style].flat(3).filter(Boolean));
test('Add keeps a 48 dp touch area when the bar is small', async () => {
  const root = await open('index', '/');
  await shrink();
  // The mock's shared values are read on render, so render once more at the small size.
  await act(async () => { barStore.reset(); });
  const boxes = root.nodes().map(flat).filter((s) => s.width === s.height && s.width >= 40 && s.width < 60).map((s) => s.width);
  expect(boxes.sort()).toEqual([42, 48]);
});

test('the label keeps its own full-size box while the bar is small, so Android never refits it (#114)', async () => {
  const root = await open('index', '/');
  await shrink();
  const boxes = root.nodes().filter((n) => n.children?.some((c) => typeof c !== 'string' && c.type === 'Text' && c.children?.includes('Home')));
  // jest's window has fontScale 2 and is wider than the bar's 480 dp maximum: less its padding, border and Add, a quarter each.
  const width = (480 - 2 * 7 - 2 * StyleSheet.hairlineWidth - (52 + 2 * 4)) / 4;
  expect(boxes.map(flat).map((s) => [s.width, s.height])).toEqual([[width, labelBox(2)]]);
  // Android caps the font but not the line height, and its shrink-to-fit then drops to 4 dp: the label scales itself.
  const label = root.nodes().find((n) => n.type === 'Text' && n.children?.includes('Home'))!;
  expect(label.props.allowFontScaling).toBe(false);
  expect(label.props.adjustsFontSizeToFit).toBeUndefined();
  expect(flat(label).fontSize).toBeCloseTo(11.5 * 1.15);
  expect(flat(label).lineHeight).toBeCloseTo(16 * 1.15);
});

test('behind the 3 buttons: the page colour, and on Search the colour of its totals', async () => {
  mockBottom = 48;
  const ground = async (name: string, path: string) => (await open(name, path)).nodes().map(flat).find((s) => s.height === 48 && s.backgroundColor)!.backgroundColor;
  expect(await ground('index', '/')).toBe('bg');
  expect(await ground('search', '/search')).toBe('surface');
});
