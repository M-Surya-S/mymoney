CREATE TABLE `accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(50) NOT NULL,
	`type` enum('bank','ewallet','paylater','cash') NOT NULL,
	`opening_balance` bigint NOT NULL DEFAULT 0,
	`opening_date` date NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`archived_at` timestamp,
	CONSTRAINT `accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `accounts_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(50) NOT NULL,
	`kind` enum('income','expense') NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`archived_at` timestamp,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_name_kind_unique` UNIQUE(`name`,`kind`)
);
--> statement-breakpoint
CREATE TABLE `presets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(50) NOT NULL,
	`category_id` int NOT NULL,
	`account_id` int NOT NULL,
	`amount` bigint,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `presets_id` PRIMARY KEY(`id`),
	CONSTRAINT `presets_name_unique` UNIQUE(`name`),
	CONSTRAINT `presets_amount_valid` CHECK(`presets`.`amount` IS NULL OR `presets`.`amount` > 0)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`date` date NOT NULL,
	`type` enum('income','expense','transfer','adjustment') NOT NULL,
	`amount` bigint NOT NULL,
	`account_id` int NOT NULL,
	`to_account_id` int,
	`category_id` int,
	`note` varchar(255),
	`parent_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `transactions_amount_valid` CHECK((`transactions`.`type` = 'adjustment' AND `transactions`.`amount` <> 0) OR (`transactions`.`type` <> 'adjustment' AND `transactions`.`amount` > 0)),
	CONSTRAINT `transactions_transfer_accounts` CHECK((`transactions`.`type` = 'transfer' AND `transactions`.`to_account_id` IS NOT NULL AND `transactions`.`to_account_id` <> `transactions`.`account_id`) OR (`transactions`.`type` <> 'transfer' AND `transactions`.`to_account_id` IS NULL)),
	CONSTRAINT `transactions_category_valid` CHECK((`transactions`.`type` IN ('income', 'expense') AND `transactions`.`category_id` IS NOT NULL) OR (`transactions`.`type` IN ('transfer', 'adjustment') AND `transactions`.`category_id` IS NULL))
);
--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `presets` ADD CONSTRAINT `presets_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_to_account_id_accounts_id_fk` FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_parent_id_transactions_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `transactions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `transactions_date_idx` ON `transactions` (`date`);--> statement-breakpoint
CREATE INDEX `transactions_account_date_idx` ON `transactions` (`account_id`,`date`);--> statement-breakpoint
CREATE INDEX `transactions_to_account_idx` ON `transactions` (`to_account_id`);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category_id`);--> statement-breakpoint
CREATE INDEX `transactions_parent_idx` ON `transactions` (`parent_id`);