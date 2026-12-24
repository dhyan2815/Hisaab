-- #99 Accounts their owner deleted, so a late request can't create them again. Only adds a table: no existing row changes.
-- Safe to run once on the live database, BEFORE deploying the server that reads it (server/lib/sync.ts):
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/007_deleted_users.sql
create table deleted_users (
  id_hash text primary key, -- sha256(user id)
  deleted_at timestamptz not null default now()
);
alter table deleted_users enable row level security;
alter table deleted_users force row level security;
create policy own_deletion on deleted_users for all
  using (id_hash = encode(sha256(convert_to(current_setting('app.user_id', true), 'UTF8')), 'hex'))
  with check (id_hash = encode(sha256(convert_to(current_setting('app.user_id', true), 'UTF8')), 'hex'));
grant select, insert on deleted_users to hisaab_app;
