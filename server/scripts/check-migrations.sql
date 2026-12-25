-- Read-only: which server/migrations files the database already has. Paste into the Neon console (production branch).
-- Every new migration adds a line here; tests/server/migrationCheck.test.ts fails without it.
with col as (select table_name || '.' || column_name as name from information_schema.columns where table_schema = 'public')
select * from (values
  ('001_google_sign_in', exists (select 1 from col where name = 'app_users.google_sub')),
  ('002_pots', exists (select 1 from col where name = 'payment_modes.pot')),
  ('003_transfers', exists (select 1 from col where name = 'settings.cash_start_date')),
  ('004_whole_rupees', exists (select 1 from col where name = 'entries.amount_rupees')),
  ('005_hidden_notes', exists (select 1 from col where name = 'settings.hidden_notes')),
  ('006_drop_transfers', to_regclass('public.transfers') is null),
  ('007_deleted_users', to_regclass('public.deleted_users') is not null)
) as t (migration, applied)
order by migration;
