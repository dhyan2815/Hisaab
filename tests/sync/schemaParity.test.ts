import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { COLUMNS } from '../../server/lib/sync';
import { SYNCED_TABLES, TABLES } from '../../src/sync/sync';

// A column missing on either side would be silently dropped by sync.
test.each(SYNCED_TABLES)('server columns match the local %s table (minus dirty)', (name) => {
  const cfg = getTableConfig(TABLES[name]);
  const local = cfg.columns.map((c) => c.name.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`)).filter((c) => c !== 'dirty');
  expect(COLUMNS[cfg.name]?.slice().sort()).toEqual(local.sort());
});
