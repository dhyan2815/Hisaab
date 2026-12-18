import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';
import { useLive } from '../../src/state/DbProvider';

jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }), openDatabaseSync: jest.fn(), openDatabaseAsync: jest.fn() }));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(), preventAutoHideAsync: jest.fn() }));
jest.mock('../../src/auth/secureStore', () => ({ secureStore: {} }));
jest.mock('../../src/db/client', () => ({ openDb: jest.fn(), migrateDb: jest.fn() }));

/** A stand-in for a drizzle select: runs sync via all(), async via then(), like the expo driver. */
const fakeQuery = (rows: string[]) => ({
  config: { table: {} },
  all: () => rows,
  then: (f: (r: string[]) => unknown) => Promise.resolve(rows).then(f),
});

const DATA: Record<string, string[]> = { nov: ['nov-entry'], dec: ['dec-entry'] };
function Screen({ month }: { month: string }) {
  const rows = useLive(fakeQuery(DATA[month]) as never, month);
  return <Text>{(rows as string[]).join(',')}</Text>;
}

test('the first frame after the filter changes shows the new rows, not the previous filter\'s', async () => {
  const r = createRoot();
  await act(async () => { r.render(<Screen month="nov" />); });
  expect(JSON.stringify(r.container.toJSON())).toContain('nov-entry');
  // Switch month; inspect the synchronous render before the async live query resolves.
  act(() => { r.render(<Screen month="dec" />); });
  expect(JSON.stringify(r.container.toJSON())).toContain('dec-entry');
  await act(async () => {});
  expect(JSON.stringify(r.container.toJSON())).toContain('dec-entry');
});
