import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';
import { useLive } from '../../src/state/live';

jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }), openDatabaseSync: jest.fn(), openDatabaseAsync: jest.fn() }));

/** A stand-in for a drizzle select on the expo driver. */
const fakeQuery = (rows: string[]) => ({ config: { table: {} }, prepare: () => ({ all: () => rows }) });

const DATA: Record<string, string[]> = { nov: ['nov-entry'], dec: ['dec-entry'] };
function Screen({ month }: { month: string }) {
  const rows = useLive(() => fakeQuery(DATA[month]), month);
  return <Text>{rows.join(',')}</Text>;
}

test('the first frame after the filter changes shows the new rows, not the previous filter\'s', async () => {
  const r = createRoot();
  await act(async () => { r.render(<Screen month="nov" />); });
  expect(JSON.stringify(r.container.toJSON())).toContain('nov-entry');
  // Switch month; inspect the synchronous render itself.
  act(() => { r.render(<Screen month="dec" />); });
  expect(JSON.stringify(r.container.toJSON())).toContain('dec-entry');
  await act(async () => {});
  expect(JSON.stringify(r.container.toJSON())).toContain('dec-entry');
});
