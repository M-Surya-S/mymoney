ALTER TABLE `categories` ADD `slug` varchar(30);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_slug_unique` UNIQUE(`slug`);--> statement-breakpoint
UPDATE `categories` SET `slug` = 'admin_fee' WHERE `name` = 'Biaya admin' AND `kind` = 'expense';
