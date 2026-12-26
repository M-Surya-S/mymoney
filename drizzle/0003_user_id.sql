ALTER TABLE `accounts` DROP INDEX `accounts_name_unique`;--> statement-breakpoint
ALTER TABLE `categories` DROP INDEX `categories_name_kind_unique`;--> statement-breakpoint
ALTER TABLE `categories` DROP INDEX `categories_slug_unique`;--> statement-breakpoint
ALTER TABLE `presets` DROP INDEX `presets_name_unique`;--> statement-breakpoint
ALTER TABLE `presets` DROP FOREIGN KEY `presets_category_id_categories_id_fk`;
--> statement-breakpoint
ALTER TABLE `presets` DROP FOREIGN KEY `presets_account_id_accounts_id_fk`;
--> statement-breakpoint
ALTER TABLE `transactions` DROP FOREIGN KEY `transactions_account_id_accounts_id_fk`;
--> statement-breakpoint
ALTER TABLE `transactions` DROP FOREIGN KEY `transactions_to_account_id_accounts_id_fk`;
--> statement-breakpoint
ALTER TABLE `transactions` DROP FOREIGN KEY `transactions_category_id_categories_id_fk`;
--> statement-breakpoint
ALTER TABLE `transactions` DROP FOREIGN KEY `transactions_parent_id_transactions_id_fk`;
--> statement-breakpoint
DROP INDEX `transactions_date_idx` ON `transactions`;--> statement-breakpoint
DROP INDEX `transactions_account_date_idx` ON `transactions`;--> statement-breakpoint
DROP INDEX `transactions_to_account_idx` ON `transactions`;--> statement-breakpoint
DROP INDEX `transactions_category_idx` ON `transactions`;--> statement-breakpoint
DROP INDEX `transactions_parent_idx` ON `transactions`;--> statement-breakpoint
ALTER TABLE `accounts` ADD `user_id` int NOT NULL;--> statement-breakpoint
ALTER TABLE `categories` ADD `user_id` int NOT NULL;--> statement-breakpoint
ALTER TABLE `presets` ADD `user_id` int NOT NULL;--> statement-breakpoint
ALTER TABLE `transactions` ADD `user_id` int NOT NULL;--> statement-breakpoint
UPDATE `accounts` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `categories` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `presets` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `transactions` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik'), `updated_at` = `updated_at`;--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_user_id_name_unique` UNIQUE(`user_id`,`name`);--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_user_id_id_unique` UNIQUE(`user_id`,`id`);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_user_id_name_kind_unique` UNIQUE(`user_id`,`name`,`kind`);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_user_id_slug_unique` UNIQUE(`user_id`,`slug`);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_user_id_id_unique` UNIQUE(`user_id`,`id`);--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_user_id_name_unique` UNIQUE(`user_id`,`name`);--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_user_id_id_unique` UNIQUE(`user_id`,`id`);--> statement-breakpoint
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_category_fk` FOREIGN KEY (`user_id`,`category_id`) REFERENCES `categories`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_account_fk` FOREIGN KEY (`user_id`,`account_id`) REFERENCES `accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_account_fk` FOREIGN KEY (`user_id`,`account_id`) REFERENCES `accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_to_account_fk` FOREIGN KEY (`user_id`,`to_account_id`) REFERENCES `accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_category_fk` FOREIGN KEY (`user_id`,`category_id`) REFERENCES `categories`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_parent_fk` FOREIGN KEY (`user_id`,`parent_id`) REFERENCES `transactions`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `transactions_user_date_idx` ON `transactions` (`user_id`,`date`);--> statement-breakpoint
CREATE INDEX `transactions_user_account_date_idx` ON `transactions` (`user_id`,`account_id`,`date`);--> statement-breakpoint
CREATE INDEX `transactions_user_to_account_idx` ON `transactions` (`user_id`,`to_account_id`);--> statement-breakpoint
CREATE INDEX `transactions_user_category_idx` ON `transactions` (`user_id`,`category_id`);--> statement-breakpoint
CREATE INDEX `transactions_user_parent_idx` ON `transactions` (`user_id`,`parent_id`);