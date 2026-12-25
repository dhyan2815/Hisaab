import { act } from 'react';
import { createRoot } from 'test-renderer';
import { FilterChips } from '../../src/components/FilterChips';
import type { EntryFilter } from '../../src/db/repo/entries';
import type { Category } from '../../src/db/schema';
import i18n from '../../src/i18n';

const mockPress: Record<string, () => void> = {};
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => () => null);
jest.mock('react-native-paper', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    Text,
    TouchableRipple: ({ children, accessibilityLabel, onPress }: { children: React.ReactNode; accessibilityLabel: string; onPress: () => void }) => {
      mockPress[accessibilityLabel] = onPress;
      return <View>{children}</View>;
    },
  };
});
jest.mock('../../src/ui/haptics', () => ({ haptic: jest.fn() }));
jest.mock('../../src/theme/theme', () => ({ useT: () => ({ colors: {}, font: {}, dark: false }) }));

const cat = (id: string, name: string) => [id, { id, name, presetKey: null } as unknown as Category] as const;
const cats = new Map([cat('c1', 'Fuel'), cat('c2', 'Food')]);

test('one chip per active part, and removing one keeps the rest', async () => {
  await i18n.changeLanguage('en');
  for (const k of Object.keys(mockPress)) delete mockPress[k];
  let filter: EntryFilter = { type: 'expense', categoryIds: ['c1', 'c2'] };
  const onChange = (update: (f: EntryFilter) => EntryFilter) => { filter = update(filter); };
  await act(async () => { createRoot().render(<FilterChips filter={filter} cats={cats} onChange={onChange} />); });
  expect(Object.keys(mockPress)).toEqual(['Remove filter Expense', 'Remove filter Fuel', 'Remove filter Food']);

  mockPress['Remove filter Fuel']();
  expect(filter).toEqual({ type: 'expense', categoryIds: ['c2'] });
  // Two quick taps before a redraw both count.
  mockPress['Remove filter Expense']();
  mockPress['Remove filter Food']();
  expect(filter).toEqual({ type: undefined, categoryIds: [] });
});
