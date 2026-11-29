-- Whole rupees: every amount column moves from integer paise to integer rupees, renamed *_rupees.
-- Half-up rounding (SQLite ROUND rounds half away from zero, so negatives mirror positives); columns that must
-- be > 0 never round down to 0. Not marked dirty: the server runs the same conversion on its own copy.
ALTER TABLE `entries` RENAME COLUMN `amount_paise` TO `amount_rupees`;
--> statement-breakpoint
UPDATE `entries` SET `amount_rupees` = MAX(1, CAST(ROUND(`amount_rupees` / 100.0) AS INTEGER));
--> statement-breakpoint
ALTER TABLE `transfers` RENAME COLUMN `amount_paise` TO `amount_rupees`;
--> statement-breakpoint
UPDATE `transfers` SET `amount_rupees` = MAX(1, CAST(ROUND(`amount_rupees` / 100.0) AS INTEGER));
--> statement-breakpoint
ALTER TABLE `favorites` RENAME COLUMN `amount_paise` TO `amount_rupees`;
--> statement-breakpoint
UPDATE `favorites` SET `amount_rupees` = MAX(1, CAST(ROUND(`amount_rupees` / 100.0) AS INTEGER));
--> statement-breakpoint
ALTER TABLE `budgets` RENAME COLUMN `limit_paise` TO `limit_rupees`;
--> statement-breakpoint
UPDATE `budgets` SET `limit_rupees` = MAX(1, CAST(ROUND(`limit_rupees` / 100.0) AS INTEGER));
--> statement-breakpoint
ALTER TABLE `settings` RENAME COLUMN `opening_balance_paise` TO `opening_balance_rupees`;
--> statement-breakpoint
ALTER TABLE `settings` RENAME COLUMN `cash_opening_paise` TO `cash_opening_rupees`;
--> statement-breakpoint
ALTER TABLE `settings` RENAME COLUMN `online_opening_paise` TO `online_opening_rupees`;
--> statement-breakpoint
UPDATE `settings` SET
  `opening_balance_rupees` = CAST(ROUND(`opening_balance_rupees` / 100.0) AS INTEGER),
  `cash_opening_rupees` = CAST(ROUND(`cash_opening_rupees` / 100.0) AS INTEGER),
  `online_opening_rupees` = CAST(ROUND(`online_opening_rupees` / 100.0) AS INTEGER);
