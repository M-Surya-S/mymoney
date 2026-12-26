CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(50) NOT NULL,
	`password_hash` varchar(255),
	`demo_expires_at` timestamp,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`),
	CONSTRAINT `users_demo_no_password` CHECK(`users`.`demo_expires_at` IS NULL OR `users`.`password_hash` IS NULL)
);
--> statement-breakpoint
INSERT INTO `users` (`username`) VALUES ('pemilik');
