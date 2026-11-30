-- Notes hidden from Recent in the Add sheet. Safe to run once on the live database, BEFORE deploying the server
-- that lists the column (server/lib/sync.ts):
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/005_hidden_notes.sql
-- Nullable so pushes from app versions that don't know the column still insert (KEEP_IF_MISSING keeps the value).
alter table settings add column hidden_notes text;
