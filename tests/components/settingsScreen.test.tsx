import { act } from 'react';
import { createRoot } from 'test-renderer';
import { LanguageCards, ThemeCards } from '../../src/components/LookCards';
import { PassbookCard } from '../../src/components/PassbookCard';
import { SettingsTiles } from '../../src/components/SettingsTiles';
import i18n from '../../src/i18n';

const mockPush = jest.fn();
const mockSync = jest.fn();
const mockAsk = jest.fn();
let mockBudgets: object[] = [];
let mockSpent = 0;
let mockFilter: unknown;
let mockIdentity: { linked?: boolean } = {};
let mockProfile: object | undefined;
let mockStatus = { status: 'idle', lastSyncedAt: null as string | null };
jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('../reanimatedMock').reanimatedMock(), FadeIn: { duration: () => undefined }, withRepeat: (v: unknown) => v }));
jest.mock('expo-router', () => ({ router: { push: (h: string) => mockPush(h) } }));
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => {
  const { View } = jest.requireActual('react-native');
  return (p: { name: string; color: string }) => <View testID={p.name} accessibilityHint={p.color} />;
});
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: View, Circle: View, G: View, Path: View };
});
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {} }));
jest.mock('react-native-paper', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return { Text, TouchableRipple: ({ borderless, ...p }: any) => <Pressable {...p} /> };
});
jest.mock('../../src/theme/theme', () => {
  const f = { regular: 'x', medium: 'x', semibold: 'x', bold: 'x' };
  const theme = { dark: true, font: { ...f, num: f }, colors: { ink: 'ink', muted: 'muted', expense: '#ff0000', income: '#00ff00', primary: '#0000ff', warnBar: 'amber', container2: 'grey' } };
  return { useT: () => theme, heroTheme: () => theme };
});
jest.mock('../../src/state/useISTToday', () => ({ useISTToday: () => '2026-12-27' }));
jest.mock('../../src/sync/useSync', () => ({ useSync: () => mockStatus, syncNow: async () => mockSync(), askSignIn: (on: boolean) => mockAsk(on) }));
jest.mock('../../src/state/DbProvider', () => ({
  useDb: () => ({ identity: mockIdentity }),
  useLiveProfile: () => mockProfile,
  useLiveCategories: () => [{ id: 'a', type: 'expense', icon: 'cart', color: '#43A047' }, { id: 'b', type: 'expense', icon: 'bus', color: '#1E88E5' }, { id: 'c', type: 'income', icon: 'store', color: '#00897B' }],
  useLivePaymentModes: () => [{ id: 'm', icon: 'cash' }],
  useLiveBudgets: () => mockBudgets,
  useLiveSums: (f: unknown) => { mockFilter = f; return [{ amountRupees: mockSpent - 100 }, { amountRupees: 100 }]; },
}));

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] | null };
const all = (n: Node | string | null): Node[] => (!n || typeof n === 'string' ? [] : [n, ...(n.children ?? []).flatMap(all)]);
const textOf = (n: Node): string => (n.children ?? []).map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
const roots: ReturnType<typeof createRoot>[] = [];
afterEach(async () => { await act(async () => { roots.splice(0).forEach((r) => r.unmount()); await i18n.changeLanguage('en'); }); });
const render = async (el: React.ReactElement) => {
  const root = createRoot();
  roots.push(root);
  await act(async () => { root.render(<>{el}</>); });
  const nodes = () => all({ type: 'root', props: {}, children: [root.container.toJSON() as Node] });
  return {
    nodes,
    labels: () => nodes().map((n) => n.props.accessibilityLabel).filter(Boolean),
    press: async (label: RegExp) => {
      const hit = nodes().find((n) => label.test(n.props.accessibilityLabel ?? '') && n.props.onClick)!;
      await act(async () => { hit.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
    },
  };
};
const overall = (limitRupees: number) => ({ id: 'o', categoryId: null, limitRupees });
beforeEach(() => {
  jest.clearAllMocks();
  mockBudgets = []; mockSpent = 42498; mockIdentity = { linked: true };
  mockProfile = { name: 'Aarav Shah', email: 'aarav@example.com' };
  mockStatus = { status: 'idle', lastSyncedAt: null };
});

describe('tiles', () => {
  test('the budget tile shows the share used and what is left of this month', async () => {
    mockBudgets = [overall(50000), { id: 'x', categoryId: 'a', limitRupees: 100 }];
    const r = await render(<SettingsTiles />);
    expect(r.labels()).toEqual(['Budgets, 84%, ₹7,502 left', 'Categories, 2 expense · 1 income', 'Payment modes, 1 mode', 'Export, Excel · PDF']);
    expect(r.nodes().some((n) => n.type === 'Text' && textOf(n) === '84%')).toBe(true); // rounded down, like the Budgets page
    expect(mockFilter).toEqual({ from: '2026-12-01', to: '2026-12-31', type: 'expense' });
  });

  test('over the limit says by how much; exactly on it is ₹0 left', async () => {
    mockBudgets = [overall(40000)];
    expect((await render(<SettingsTiles />)).labels()[0]).toBe('Budgets, 106%, Over by ₹2,498');
    mockBudgets = [overall(42498)];
    expect((await render(<SettingsTiles />)).labels()[0]).toBe('Budgets, 100%, ₹0 left');
  });

  test('without an overall limit: the category limits, or none', async () => {
    mockBudgets = [{ id: 'x', categoryId: 'a', limitRupees: 100 }];
    const r = await render(<SettingsTiles />);
    expect(r.labels()[0]).toBe('Budgets, 1 category');
    expect(r.nodes().some((n) => /%$/.test(textOf(n)))).toBe(false);
    mockBudgets = [];
    expect((await render(<SettingsTiles />)).labels()[0]).toBe('Budgets, No limit');
  });

  test('each tile opens its page', async () => {
    const r = await render(<SettingsTiles />);
    for (const l of [/^Budgets/, /^Categories/, /^Payment/, /^Export/]) await r.press(l);
    expect(mockPush.mock.calls.flat()).toEqual(['/settings/budgets', '/settings/categories', '/settings/payment-modes', '/settings/export']);
  });
});

describe('passbook card', () => {
  const texts = (nodes: Node[]) => nodes.filter((n) => n.type === 'Text').map(textOf);
  const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('at rest it shows the email; the name opens Account and the cloud backs up', async () => {
    const onOpen = jest.fn();
    mockStatus = { status: 'idle', lastSyncedAt: '2026-12-27T15:10:00Z' };
    const r = await render(<PassbookCard onOpen={onOpen} />);
    expect(r.labels()).toEqual(['Account, Aarav Shah, aarav@example.com', 'Backed up 27 Dec 2026, 8:40 PM. Tap to back up now']);
    expect(texts(r.nodes())).toEqual(['AS', 'Aarav Shah', 'aarav@example.com']);
    await r.press(/^Account/);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(mockSync).not.toHaveBeenCalled();
  });

  test('after a tap the email line says when, then the email comes back', async () => {
    mockStatus = { status: 'idle', lastSyncedAt: '2026-12-27T15:10:00Z' };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    await r.press(/^Backed up/);
    expect(mockSync).toHaveBeenCalledTimes(1);
    expect(texts(r.nodes())).toContain('Backed up 8:40 PM');
    expect(texts(r.nodes())).not.toContain('aarav@example.com');
    await wait(4200);
    expect(texts(r.nodes())).toContain('aarav@example.com');
  });

  test('an older backup is named by its day', async () => {
    mockStatus = { status: 'idle', lastSyncedAt: '2026-12-20T15:10:00Z' };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    await r.press(/^Backed up/);
    expect(texts(r.nodes())).toContain('Backed up 20 Dec, 8:40 PM');
  });

  test('the status stays on the line while a tapped backup is still running', async () => {
    mockStatus = { status: 'syncing', lastSyncedAt: null };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    expect(texts(r.nodes())).toContain('aarav@example.com');
    await r.press(/^Backing up/);
    await wait(60_000);
    expect(texts(r.nodes())).toContain('Backing up…');
  });

  test('a failed backup says so without a tap, and stays', async () => {
    mockStatus = { status: 'error', lastSyncedAt: null };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    await wait(60_000);
    const target = r.nodes().find((n) => n.props.testID === 'backup-line')!;
    expect(target.props.style).toMatchObject({ minHeight: 48 });
    await act(async () => { target.props.onClick({ stopPropagation() {}, preventDefault() {}, nativeEvent: {} }); });
    expect(mockSync).toHaveBeenCalledTimes(1);
  });

  test('signed out by another phone: the cloud asks to sign in again instead', async () => {
    mockStatus = { status: 'signedOut', lastSyncedAt: null };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    expect(texts(r.nodes())).toContain('Signed out. Tap to sign in');
    await r.press(/^Signed out/);
    expect(mockAsk).toHaveBeenCalledWith(true);
    expect(mockSync).not.toHaveBeenCalled();
  });

  test('the live region stays mounted while the line changes, so TalkBack hears it', async () => {
    mockStatus = { status: 'idle', lastSyncedAt: '2026-12-27T15:10:00Z' };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    const region = () => r.nodes().filter((n) => n.props.accessibilityLiveRegion === 'polite');
    const before = region();
    expect(before.map((n) => n.type)).toEqual(['View']);
    await r.press(/^Backed up/);
    expect(textOf(region()[0])).toBe('Backed up 8:40 PM');
  });

  test('a second tap starts the 4.2 s again', async () => {
    mockStatus = { status: 'offline', lastSyncedAt: null };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    await r.press(/^Offline/);
    await wait(4000);
    await r.press(/^Offline/);
    await wait(4000);
    expect(texts(r.nodes())).toContain('Offline. Will back up when connected');
    await wait(200);
    expect(texts(r.nodes())).toContain('aarav@example.com');
  });

  test('offline: a muted crossed-out cloud, and a tap says it will back up later', async () => {
    mockStatus = { status: 'offline', lastSyncedAt: null };
    const r = await render(<PassbookCard onOpen={() => {}} />);
    expect(r.nodes().find((n) => n.props.testID === 'cloud-off-outline')?.props.accessibilityHint).toBe('muted');
    expect(texts(r.nodes())).toContain('aarav@example.com');
    await r.press(/^Offline/);
    expect(texts(r.nodes())).toContain('Offline. Will back up when connected');
  });

  test('without sign-in it carries the app name, never a leftover profile', async () => {
    mockIdentity = {};
    expect((await render(<PassbookCard onOpen={() => {}} />)).labels()[0]).toBe('Account, Hisaab, Your data');
  });
});

describe('look', () => {
  const chosen = (nodes: Node[]) => nodes.filter((n) => n.props.accessibilityState?.checked).map((n) => n.props.accessibilityLabel);
  test('theme cards mark the current one and report only a change', async () => {
    const onChange = jest.fn();
    const r = await render(<ThemeCards value="system" onChange={onChange} />);
    expect(chosen(r.nodes())).toEqual(['System']);
    await r.press(/^System$/);
    expect(onChange).not.toHaveBeenCalled();
    await r.press(/^Dark$/);
    expect(onChange).toHaveBeenCalledWith('dark');
  });

  test('each language card speaks its own language, whichever is on', async () => {
    for (const lang of ['en', 'gu'] as const) {
      await act(async () => { await i18n.changeLanguage(lang); });
      const r = await render(<LanguageCards value={lang} onChange={() => {}} />);
      const text = r.nodes().filter((n) => n.type === 'Text').map(textOf);
      expect(text).toEqual(expect.arrayContaining(['English', 'Groceries, today', 'ગુજરાતી', 'કરિયાણું, આજે']));
      expect(chosen(r.nodes())).toEqual([lang === 'en' ? 'English' : 'ગુજરાતી']);
    }
  });
});
