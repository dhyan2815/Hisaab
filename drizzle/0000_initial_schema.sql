CREATE TABLE `budget_alerts_sent` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`budget_id` text NOT NULL,
	`month` text NOT NULL,
	`threshold` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `budget_alerts_sent_uq` ON `budget_alerts_sent` (`budget_id`,`month`,`threshold`);--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`category_id` text,
	`limit_paise` integer NOT NULL,
	CONSTRAINT "budgets_limit_chk" CHECK("budgets"."limit_paise" > 0)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_preset` integer DEFAULT 0 NOT NULL,
	`preset_key` text,
	`hidden` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_type_chk" CHECK("categories"."type" in ('expense','income'))
);
--> statement-breakpoint
CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`occurred_at` text NOT NULL,
	`occurred_date` text NOT NULL,
	`category_id` text NOT NULL,
	`payment_mode_id` text NOT NULL,
	`note` text,
	CONSTRAINT "entries_type_chk" CHECK("entries"."type" in ('expense','income')),
	CONSTRAINT "entries_amount_chk" CHECK("entries"."amount_paise" > 0),
	CONSTRAINT "entries_note_chk" CHECK("entries"."note" is null or length("entries"."note") <= 200)
);
--> statement-breakpoint
CREATE INDEX `entries_occurred_date_idx` ON `entries` (`occurred_date`);--> statement-breakpoint
CREATE TABLE `favorites` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`label` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category_id` text NOT NULL,
	`payment_mode_id` text NOT NULL,
	`note` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "favorites_amount_chk" CHECK("favorites"."amount_paise" > 0),
	CONSTRAINT "favorites_note_chk" CHECK("favorites"."note" is null or length("favorites"."note") <= 200)
);
--> statement-breakpoint
CREATE TABLE `payment_modes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_preset` integer DEFAULT 0 NOT NULL,
	`preset_key` text,
	`hidden` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`dirty` integer DEFAULT 1 NOT NULL,
	`language` text DEFAULT 'en' NOT NULL,
	`theme` text DEFAULT 'system' NOT NULL,
	`balance_enabled` integer DEFAULT 0 NOT NULL,
	`opening_balance_paise` integer DEFAULT 0 NOT NULL,
	`balance_start_date` text,
	`reminder_enabled` integer DEFAULT 1 NOT NULL,
	`reminder_time` text DEFAULT '21:30' NOT NULL,
	`summary_enabled` integer DEFAULT 1 NOT NULL,
	`onboarded` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`table_name` text PRIMARY KEY NOT NULL,
	`last_pulled_at` text
);
