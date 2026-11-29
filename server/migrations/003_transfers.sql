-- #19 transfers between pots + per-pot opening balances. Run after 002_pots.sql, once:
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/003_transfers.sql
alter table settings
  add column cash_opening_paise bigint,
  add column cash_start_date text check (cash_start_date ~ '^\d{4}-\d\d-\d\d$'),
  add column online_opening_paise bigint,
  add column online_start_date text check (online_start_date ~ '^\d{4}-\d\d-\d\d$');

create table transfers (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  from_pot text not null check (from_pot in ('cash', 'online')),
  to_pot text not null check (to_pot in ('cash', 'online')),
  amount_paise bigint not null check (amount_paise > 0),
  occurred_at iso_ts not null,
  occurred_date text not null check (occurred_date ~ '^\d{4}-\d\d-\d\d$'),
  note varchar(200),
  check (from_pot <> to_pot)
);

create trigger transfers_seq before insert or update on transfers for each row execute function set_server_seq();
create index transfers_pull_idx on transfers (user_id, server_seq);
alter table transfers enable row level security;
alter table transfers force row level security;
create policy own_rows on transfers for all
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
grant select, insert, update, delete on transfers to hisaab_app;
