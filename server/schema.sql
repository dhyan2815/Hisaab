-- Hisaab cloud schema (Neon Postgres). Apply once to an empty database.
-- Mirrors the local SQLite schema (drizzle/), snake_case, plus server_seq (pull cursor).
-- Every request runs as role hisaab_app with app.user_id set; RLS limits it to that user's rows.

create role hisaab_app nologin;
grant hisaab_app to current_user; -- lets the connection user `set local role hisaab_app`

-- Client timestamps stay ISO strings (Date.toISOString) so LWW string compares match the device.
create domain iso_ts as text check (value ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$');

create sequence sync_seq;

create function set_server_seq() returns trigger language plpgsql as $$
begin
  new.server_seq := nextval('sync_seq');
  return new;
end $$;

create table app_users (
  id uuid primary key,
  token_hash text not null,
  created_at timestamptz not null default now(),
  google_sub text unique, -- set by Google sign-in (#16); null for unlinked device identities
  email text,
  name text,
  phone text,
  profile_updated_at timestamptz
);

create table categories (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  name text not null,
  type text not null check (type in ('expense', 'income')),
  icon text not null,
  color text not null,
  sort_order integer not null default 0,
  is_preset integer not null default 0,
  preset_key text,
  hidden integer not null default 0
);

create table payment_modes (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  name text not null,
  icon text not null,
  sort_order integer not null default 0,
  is_preset integer not null default 0,
  preset_key text,
  hidden integer not null default 0,
  pot text check (pot in ('cash', 'online')) -- #19; null = default by preset_key
);

create table entries (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  type text not null check (type in ('expense', 'income')),
  amount_rupees bigint not null check (amount_rupees > 0),
  occurred_at iso_ts not null,
  occurred_date text not null check (occurred_date ~ '^\d{4}-\d\d-\d\d$'),
  category_id uuid not null,
  payment_mode_id uuid not null,
  note varchar(200)
);

create table budgets (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  category_id uuid,
  limit_rupees bigint not null check (limit_rupees > 0)
);

create table budget_alerts_sent (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  budget_id uuid not null,
  month text not null check (month ~ '^\d{4}-\d\d$'),
  threshold integer not null check (threshold in (80, 100))
);

create table favorites (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  label text not null,
  type text not null check (type in ('expense', 'income')),
  amount_rupees bigint not null check (amount_rupees > 0),
  category_id uuid not null,
  payment_mode_id uuid not null,
  note varchar(200),
  sort_order integer not null default 0
);

create table settings (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  language text not null default 'en' check (language in ('en', 'gu')),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  balance_enabled integer not null default 0,
  opening_balance_rupees bigint not null default 0,
  balance_start_date text,
  reminder_enabled integer not null default 1,
  reminder_time text not null default '21:30',
  summary_enabled integer not null default 1,
  onboarded integer not null default 0,
  pots_enabled integer, -- #19; null = off (rows from app versions before it)
  cash_opening_rupees bigint,
  cash_start_date text check (cash_start_date ~ '^\d{4}-\d\d-\d\d$'),
  online_opening_rupees bigint,
  online_start_date text check (online_start_date ~ '^\d{4}-\d\d-\d\d$'),
  hidden_notes text -- JSON {"<lowercased note>": "<ISO hidden at>"}: notes hidden from Recent in the Add sheet
);

-- #19 money moved between pots (ATM withdrawal = online → cash). Never income or spending.
create table transfers (
  id uuid primary key,
  user_id uuid not null references app_users on delete cascade,
  created_at iso_ts not null,
  updated_at iso_ts not null,
  deleted_at iso_ts,
  server_seq bigint not null default 0,
  from_pot text not null check (from_pot in ('cash', 'online')),
  to_pot text not null check (to_pot in ('cash', 'online')),
  amount_rupees bigint not null check (amount_rupees > 0),
  occurred_at iso_ts not null,
  occurred_date text not null check (occurred_date ~ '^\d{4}-\d\d-\d\d$'),
  note varchar(200),
  check (from_pot <> to_pot)
);

do $$
declare t text;
begin
  foreach t in array array['categories', 'payment_modes', 'entries', 'transfers', 'budgets', 'budget_alerts_sent', 'favorites', 'settings'] loop
    execute format('create trigger %I before insert or update on %I for each row execute function set_server_seq()', t || '_seq', t);
    execute format('create index %I on %I (user_id, server_seq)', t || '_pull_idx', t);
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format($p$create policy own_rows on %I for all
      using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
      with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid)$p$, t);
    execute format('grant select, insert, update, delete on %I to hisaab_app', t);
  end loop;
end $$;

alter table app_users enable row level security;
alter table app_users force row level security;
create policy own_user on app_users for all
  using (id = nullif(current_setting('app.user_id', true), '')::uuid)
  with check (id = nullif(current_setting('app.user_id', true), '')::uuid);
-- Sign-in looks a user up by Google account before it knows the user id; this allows exactly that row.
create policy by_google_sub on app_users for select
  using (google_sub = nullif(current_setting('app.google_sub', true), ''));
grant select, insert, update, delete on app_users to hisaab_app;
grant usage on sequence sync_seq to hisaab_app;
