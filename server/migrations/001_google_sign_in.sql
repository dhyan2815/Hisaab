-- #16 Google sign-in: profile + google_sub on app_users. Safe to run once on the live database:
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/001_google_sign_in.sql
alter table app_users
  add column google_sub text unique,
  add column email text,
  add column name text,
  add column phone text,
  add column profile_updated_at timestamptz;

-- Sign-in looks a user up by Google account before it knows the user id; this allows exactly that row.
create policy by_google_sub on app_users for select
  using (google_sub = nullif(current_setting('app.google_sub', true), ''));
grant update on app_users to hisaab_app;
