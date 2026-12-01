PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_products` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`category` text,
	`count_method` text NOT NULL,
	`current_qty` real,
	`min_qty` real,
	`unit` text,
	`current_status` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_products`(`id`, `name`, `category`, `count_method`, `current_qty`, `min_qty`, `unit`, `current_status`, `created_at`, `updated_at`) SELECT `id`, `name`, `category`, `count_method`, `current_qty`, `min_qty`, `unit`, `current_status`, `created_at`, `updated_at` FROM `products`;--> statement-breakpoint
DROP TABLE `products`;--> statement-breakpoint
ALTER TABLE `__new_products` RENAME TO `products`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_products_category` ON `products` (`category`);