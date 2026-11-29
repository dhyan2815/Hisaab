-- Whole rupees: amount columns move from paise to rupees and are renamed *_rupees. Run after 003, once, together
-- with the server deploy that reads the new names:
--   node --env-file=<pulled env> scripts/migrate.mjs migrations/004_whole_rupees.sql
-- round() on numeric rounds half away from zero, the same as the device's SQLite ROUND (drizzle/0007), so both copies
-- convert identically. Columns that must be > 0 never round to 0. The updates bump server_seq, so devices re-pull.
alter table entries rename column amount_paise to amount_rupees;
update entries set amount_rupees = greatest(1, round(amount_rupees / 100.0));
alter table transfers rename column amount_paise to amount_rupees;
update transfers set amount_rupees = greatest(1, round(amount_rupees / 100.0));
alter table favorites rename column amount_paise to amount_rupees;
update favorites set amount_rupees = greatest(1, round(amount_rupees / 100.0));
alter table budgets rename column limit_paise to limit_rupees;
update budgets set limit_rupees = greatest(1, round(limit_rupees / 100.0));
alter table settings rename column opening_balance_paise to opening_balance_rupees;
alter table settings rename column cash_opening_paise to cash_opening_rupees;
alter table settings rename column online_opening_paise to online_opening_rupees;
update settings set
  opening_balance_rupees = round(opening_balance_rupees / 100.0),
  cash_opening_rupees = round(cash_opening_rupees / 100.0),
  online_opening_rupees = round(online_opening_rupees / 100.0);
