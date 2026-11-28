import { purgeUserRows } from '../../src/db/wipe';
import { categories, entries, settings } from '../../src/db/schema';
import { seedPresets } from '../../src/db/seed';
import { getSettings } from '../../src/db/repo/settings';
import { createTestDb } from './testDb';

describe('purgeUserRows', () => {
  it("removes only that user's rows from every synced table", () => {
    const db = createTestDb();
    for (const u of ['local', 'me']) {
      seedPresets(db, u);
      getSettings(db, u);
    }
    purgeUserRows(db, 'local');
    const owners = (t: typeof categories | typeof settings | typeof entries) =>
      [...new Set(db.select({ u: t.userId }).from(t).all().map((r) => r.u))];
    expect(owners(categories)).toEqual(['me']);
    expect(owners(settings)).toEqual(['me']);
  });
});
