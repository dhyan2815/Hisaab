-- #19 Cash vs Online pots. Safe to run once on the live database:
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/002_pots.sql
-- Nullable so pushes from app versions that don't know the column still insert.
alter table payment_modes add column pot text check (pot in ('cash', 'online'));
alter table settings add column pots_enabled integer;
