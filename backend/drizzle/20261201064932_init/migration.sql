CREATE TABLE `notifications` (
	`id` text PRIMARY KEY,
	`recipient_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`reference_id` text,
	`is_read` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT `fk_notifications_recipient_id_users_id_fk` FOREIGN KEY (`recipient_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `product_request_items` (
	`id` text PRIMARY KEY,
	`request_id` text NOT NULL,
	`item_name` text NOT NULL,
	`quantity` real NOT NULL,
	`unit` text NOT NULL,
	`item_detail` text,
	CONSTRAINT `fk_product_request_items_request_id_product_requests_id_fk` FOREIGN KEY (`request_id`) REFERENCES `product_requests`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `product_requests` (
	`id` text PRIMARY KEY,
	`requester_id` text,
	`requester_name` text NOT NULL,
	`reason` text NOT NULL,
	`note` text,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`reviewed_by` text,
	`reviewer_name` text,
	`admin_note` text,
	`reviewed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT `fk_product_requests_requester_id_users_id_fk` FOREIGN KEY (`requester_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_product_requests_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`category` text,
	`count_method` text NOT NULL,
	`current_qty` real,
	`min_qty` real,
	`unit` text NOT NULL,
	`current_status` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `stock_logs` (
	`id` text PRIMARY KEY,
	`product_id` text,
	`product_name` text NOT NULL,
	`user_id` text,
	`user_name` text NOT NULL,
	`action_type` text NOT NULL,
	`previous_qty` real,
	`new_qty` real,
	`previous_status` text,
	`new_status` text,
	`unit` text,
	`note` text,
	`created_at` text NOT NULL,
	CONSTRAINT `fk_stock_logs_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_stock_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY,
	`username` text NOT NULL UNIQUE,
	`password_hash` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text DEFAULT 'STAFF' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_notifications_recipient` ON `notifications` (`recipient_id`,`is_read`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_request_items_request` ON `product_request_items` (`request_id`);--> statement-breakpoint
CREATE INDEX `idx_requests_requester` ON `product_requests` (`requester_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_requests_status` ON `product_requests` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_products_category` ON `products` (`category`);--> statement-breakpoint
CREATE INDEX `idx_stock_logs_user_time` ON `stock_logs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_stock_logs_product_time` ON `stock_logs` (`product_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_stock_logs_time` ON `stock_logs` (`created_at`);