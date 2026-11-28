CREATE TABLE `catalog_keys` (
	`owner` text PRIMARY KEY NOT NULL,
	`ciphertext` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `records` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`kind` text NOT NULL,
	`day` text NOT NULL,
	`value` text NOT NULL,
	`rev` integer NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `owner_kind_day` ON `records` (`owner`,`kind`,`day`);