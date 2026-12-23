import { act } from 'react';
import { createRoot } from 'test-renderer';
import { EntryRow } from '../../src/components/EntryRow';
import type { Category, Entry } from '../../src/db/schema';
import i18n from '../../src/i18n';

jest.mock('react-native-reanimated', () => jest.requireActual('../reanimatedMock').reanimatedMock());
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => null);
jest.mock('react-native-paper', () => {
  const { Text, View } = jest.requireActual('react-native');
  return { Text, TouchableRipple: ({ children }: { children: React.ReactNode }) => <View>{children}</View> };
});
jest.mock('../../src/theme/theme', () => ({
  useT: () => ({ colors: { muted: '#888888', hairline: '#ccc', ink: '#000', expense: 'red', income: 'green' }, font: { semibold: 'x', regular: 'x', num: { semibold: 'x' } }, dark: false }),
}));

const category = { id: 'c1', presetKey: 'food', name: 'Food & Dining', color: '#ff0000', icon: 'food' } as Category;
const entry = { id: 'e1', categoryId: 'c1', paymentModeId: 'm1', type: 'expense', amountRupees: 100, note: null, occurredAt: '2026-12-01T08:00:00.000Z' } as unknown as Entry;

const texts = (node: unknown): string[] =>
  typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(texts) : node && typeof node === 'object' && 'children' in node ? texts((node as { children: unknown }).children) : [];

test('a memoized EntryRow re-renders its preset category name when the language changes', async () => {
  await act(async () => { await i18n.changeLanguage('gu'); });
  const root = createRoot();
  await act(async () => { root.render(<EntryRow entry={entry} category={category} />); });
  const gu = i18n.t('category.food');
  expect(texts(root.container.toJSON())).toContain(gu);

  await act(async () => { await i18n.changeLanguage('en'); });
  const en = i18n.t('category.food');
  expect(en).not.toBe(gu);
  expect(texts(root.container.toJSON())).toContain(en);
});
