import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';
import { resetLive, useLive } from '../../src/state/live';

const mockListeners = new Set<(e: { tableName: string }) => void>();
jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: (f: (e: { tableName: string }) => void) => { mockListeners.add(f); return { remove: () => mockListeners.delete(f) }; },
}));
jest.mock('drizzle-orm', () => ({ ...jest.requireActual('drizzle-orm'), getTableName: (t: { n: string }) => t.n }));

type R = { id: string; amount: number; dirty: number };
let rows: R[];
let runs: number;
const query = () => ({
  config: { table: { n: 'entries' } },
  prepare: () => ({ all: () => { runs++; return rows.map((r) => ({ ...r })); } }),
});

const seen: Record<string, R[][]> = {};
function Reader({ name, k = 'k' }: { name: string; k?: string }) {
  const data = useLive<R>(query, k);
  (seen[name] ??= []).push(data);
  return <Text>{data.map((r) => r.amount).join(',')}</Text>;
}

/** What SQLite does for a statement touching n rows: one event per row. */
const change = (n = 1, tableName = 'entries') => act(async () => {
  for (let i = 0; i < n; i++) mockListeners.forEach((f) => f({ tableName }));
  await new Promise((r) => setTimeout(r, 5));
});

let root: ReturnType<typeof createRoot>;
afterEach(() => act(async () => { root.unmount(); }));

beforeEach(() => {
  root = createRoot();
  resetLive();
  for (const k of Object.keys(seen)) delete seen[k];
  rows = [{ id: 'a', amount: 1, dirty: 1 }, { id: 'b', amount: 2, dirty: 1 }];
  runs = 0;
});

test('screens reading the same rows share one query', async () => {
  await act(async () => { root.render(<><Reader name="x" /><Reader name="y" /></>); });
  expect(runs).toBe(1);
  expect(seen.x[0]).toBe(seen.y[0]);
});

test('a write touching 500 rows runs the query once more, not 500 times', async () => {
  await act(async () => { root.render(<Reader name="x" />); });
  rows = [...rows, { id: 'c', amount: 3, dirty: 1 }];
  await change(500);
  expect(runs).toBe(2);
  expect(seen.x.at(-1)).toHaveLength(3);
});

test('unchanged rows keep their identity, and a sync that only clears dirty renders nothing', async () => {
  await act(async () => { root.render(<Reader name="x" />); });
  const [a, b] = seen.x[0];
  rows = [{ ...rows[0] }, { ...rows[1], amount: 9 }];
  await change();
  expect(seen.x.at(-1)![0]).toBe(a);
  expect(seen.x.at(-1)![1]).not.toBe(b);
  const renders = seen.x.length;
  rows = rows.map((r) => ({ ...r, dirty: 0 }));
  await change(2);
  expect(seen.x).toHaveLength(renders);
});

test('another table changing runs nothing', async () => {
  await act(async () => { root.render(<Reader name="x" />); });
  await change(3, 'settings');
  expect(runs).toBe(1);
});

test('rows cached while no screen shows them are read again if the table changed since', async () => {
  await act(async () => { root.render(<Reader name="x" />); });
  await act(async () => { root.render(<Text>away</Text>); });
  rows = [{ id: 'a', amount: 7, dirty: 0 }];
  await change();
  await act(async () => { root.render(<Reader name="x" />); });
  expect(seen.x.at(-1)!.map((r) => r.amount)).toEqual([7]);
});
