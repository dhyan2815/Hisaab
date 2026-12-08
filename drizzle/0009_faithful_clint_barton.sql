CREATE TABLE `nudge_cache` (
	`id` integer PRIMARY KEY NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nudge_log` (
	`id` text PRIMARY KEY NOT NULL,
	`ist_date` text NOT NULL,
	`slot` integer NOT NULL,
	`fire_at` text NOT NULL,
	`category` text NOT NULL,
	`line_index` integer NOT NULL,
	`key` text
);
