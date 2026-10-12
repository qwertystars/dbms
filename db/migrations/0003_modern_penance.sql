CREATE TABLE `help_replies` (
	`id` text PRIMARY KEY NOT NULL,
	`help_request_id` text NOT NULL,
	`author_account_id` text NOT NULL,
	`body` text NOT NULL,
	`is_offer` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`help_request_id`) REFERENCES `help_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`author_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `help_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`author_account_id` text NOT NULL,
	`title` text NOT NULL,
	`details` text,
	`work_field` text,
	`skill` text,
	`city` text,
	`status` text DEFAULT 'OPEN' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`resolved_at` integer,
	`deleted_at` integer,
	FOREIGN KEY (`family_id`) REFERENCES `families`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`author_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `people` ADD `organization` text;--> statement-breakpoint
ALTER TABLE `people` ADD `work_field` text;--> statement-breakpoint
ALTER TABLE `people` ADD `city` text;--> statement-breakpoint
ALTER TABLE `people` ADD `education_degree` text;--> statement-breakpoint
ALTER TABLE `people` ADD `education_institution` text;--> statement-breakpoint
ALTER TABLE `people` ADD `skills` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `people` ADD `help_topics` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `people` ADD `open_to_help` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `help_replies_help_request_id` ON `help_replies` (`help_request_id`);--> statement-breakpoint
CREATE INDEX `help_requests_family_status_created_at` ON `help_requests` (`family_id`,`status`,`created_at`);