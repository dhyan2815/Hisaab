-- #19 Part 2: hiding is replaced by deleting. Rows the user hid become soft-deleted, once.
-- "Other" is permanent, so a hidden Other is shown again instead. A renamed preset has lost its preset_key and
-- Other can only be told apart by its uuidv5 id (not computable here), so renamed presets are shown again too.
UPDATE `categories` SET `hidden` = 0 WHERE `hidden` = 1
  AND (`preset_key` IN ('other_expense', 'other_income') OR (`is_preset` = 1 AND `preset_key` IS NULL));
--> statement-breakpoint
-- A deleted category's budget goes with it (nothing new can be logged against it).
UPDATE `budgets` SET `deleted_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `dirty` = 1
  WHERE `deleted_at` IS NULL AND `category_id` IN (SELECT `id` FROM `categories` WHERE `hidden` = 1 AND `deleted_at` IS NULL);
--> statement-breakpoint
UPDATE `categories` SET `deleted_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `dirty` = 1
  WHERE `hidden` = 1 AND `deleted_at` IS NULL;
--> statement-breakpoint
-- Never leave zero payment modes: if every live mode is hidden, keep them all.
UPDATE `payment_modes` SET `deleted_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), `dirty` = 1
  WHERE `hidden` = 1 AND `deleted_at` IS NULL
    AND (SELECT count(*) FROM `payment_modes` WHERE `deleted_at` IS NULL AND `hidden` = 0) > 0;
