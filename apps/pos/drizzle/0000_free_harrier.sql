CREATE TABLE `cash_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`icon` text,
	`sort` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cash_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`session_id` text,
	`business_date` text NOT NULL,
	`type` text NOT NULL,
	`category_id` text,
	`amount` integer NOT NULL,
	`from_account_id` text,
	`to_account_id` text,
	`photo_path` text,
	`note` text,
	`occurred_at` text NOT NULL,
	`created_by` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cash_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`device_id` text NOT NULL,
	`business_date` text NOT NULL,
	`opened_by` text NOT NULL,
	`opened_at` text NOT NULL,
	`opening_cash` integer NOT NULL,
	`closed_by` text,
	`closed_at` text,
	`counted_cash` integer,
	`expected_cash` integer,
	`difference` integer,
	`note` text,
	`approved_by` text
);
--> statement-breakpoint
CREATE TABLE `channels` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`logo` text,
	`commission_bp` integer DEFAULT 0 NOT NULL,
	`settles_to` text,
	`sort` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `menu_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`name` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `menu_items` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`category_id` text NOT NULL,
	`name` text NOT NULL,
	`photo_url` text,
	`sort` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `menu_prices` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`menu_item_id` text NOT NULL,
	`channel_id` text NOT NULL,
	`price` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `menu_prices_item_idx` ON `menu_prices` (`menu_item_id`);--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `money_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`name` text NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`order_id` text NOT NULL,
	`menu_item_id` text NOT NULL,
	`name_snapshot` text NOT NULL,
	`unit_price_snapshot` integer NOT NULL,
	`qty` integer NOT NULL,
	`note` text,
	`cancelled_at` text,
	`cancelled_by` text,
	`cancel_reason` text,
	`created_by` text
);
--> statement-breakpoint
CREATE INDEX `order_items_order_idx` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`session_id` text NOT NULL,
	`business_date` text NOT NULL,
	`order_no` text NOT NULL,
	`channel_id` text NOT NULL,
	`table_id` text,
	`customer_label` text,
	`ojol_ref` text,
	`status` text DEFAULT 'open' NOT NULL,
	`subtotal` integer DEFAULT 0 NOT NULL,
	`commission` integer DEFAULT 0 NOT NULL,
	`net_total` integer DEFAULT 0 NOT NULL,
	`opened_at` text NOT NULL,
	`paid_at` text,
	`cancelled_at` text,
	`cancelled_by` text,
	`cancel_reason` text,
	`approved_by` text,
	`created_by` text NOT NULL,
	`device_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orders_date_idx` ON `orders` (`business_date`);--> statement-breakpoint
CREATE TABLE `outbox` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_name` text NOT NULL,
	`row_id` text NOT NULL,
	`op` text DEFAULT 'upsert' NOT NULL,
	`payload` text NOT NULL,
	`created_at` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`rejected` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`order_id` text NOT NULL,
	`method` text NOT NULL,
	`amount` integer NOT NULL,
	`cash_received` integer,
	`change` integer,
	`account_id` text,
	`is_duplicate` integer DEFAULT false NOT NULL,
	`paid_by` text,
	`paid_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`name` text NOT NULL,
	`photo_url` text,
	`role` text NOT NULL,
	`pin_hash` text,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tables` (
	`id` text PRIMARY KEY NOT NULL,
	`outlet_id` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	`deleted_at` text,
	`label` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
