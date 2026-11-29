CREATE TABLE `profile` (
	`user_id` text PRIMARY KEY NOT NULL,
	`name` text,
	`email` text,
	`phone` text,
	`updated_at` text NOT NULL,
	`dirty` integer DEFAULT 1 NOT NULL
);
