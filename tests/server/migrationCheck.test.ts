/**
 * @jest-environment node
 */
// The release check (docs/RELEASE.md) must know every migration, or a missing one goes unnoticed.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { tx, usePostgres } from './pg';

usePostgres();
const server = join(__dirname, '../../server');
const check = async () => (await tx([{ sql: readFileSync(join(server, 'scripts/check-migrations.sql'), 'utf8') }]))[0];

test('lists every migration, all applied on a database made from schema.sql', async () => {
  const files = readdirSync(join(server, 'migrations')).map((f) => f.replace('.sql', '')).sort();
  expect(await check()).toEqual(files.map((migration) => ({ migration, applied: true })));
});

test('shows a migration that is missing', async () => {
  await tx([{ sql: 'drop table deleted_users' }]);
  expect((await check()).filter((r) => !r.applied)).toEqual([{ migration: '007_deleted_users', applied: false }]);
});
