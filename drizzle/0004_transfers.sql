CREATE TABLE `transfers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`from_pot` text NOT NULL,
	`to_pot` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`occurred_at` text NOT NULL,
	`occurred_date` text NOT NULL,
	`note` text,
	CONSTRAINT "transfers_pots_chk" CHECK("transfers"."from_pot" in ('cash','online') and "transfers"."to_pot" in ('cash','online') and "transfers"."from_pot" <> "transfers"."to_pot"),
	CONSTRAINT "transfers_amount_chk" CHECK("transfers"."amount_paise" > 0),
	CONSTRAINT "transfers_note_chk" CHECK("transfers"."note" is null or length("transfers"."note") <= 200)
);
--> statement-breakpoint
CREATE INDEX `transfers_occurred_date_idx` ON `transfers` (`occurred_date`);