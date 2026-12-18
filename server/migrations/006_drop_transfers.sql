-- Move money is removed for good (#40 removed the feature; this drops its table).
-- Run once on the live database, AFTER deploying the server without the transfers table (server/lib/sync.ts):
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/006_drop_transfers.sql
-- This permanently deletes any transfer rows still in the cloud. The app no longer syncs or reads them.
drop table if exists transfers cascade;
