CREATE TABLE `chapter_days` (
	`chapterId` int NOT NULL,
	`day` date NOT NULL,
	`views` int NOT NULL DEFAULT 0,
	`finishes` int NOT NULL DEFAULT 0,
	CONSTRAINT `chapter_days_chapterId_day_pk` PRIMARY KEY(`chapterId`,`day`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`kind` enum('chapter','comment','reply') NOT NULL,
	`ref` varchar(40) NOT NULL,
	`chapterId` int NOT NULL,
	`commentId` int,
	`seen` boolean NOT NULL DEFAULT false,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `notifications_once` UNIQUE(`userId`,`ref`)
);
--> statement-breakpoint
ALTER TABLE `comments` ADD `parentId` int;--> statement-breakpoint
ALTER TABLE `users` ADD `bio` varchar(300) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `chapter_days` ADD CONSTRAINT `chapter_days_chapterId_chapters_id_fk` FOREIGN KEY (`chapterId`) REFERENCES `chapters`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_chapterId_chapters_id_fk` FOREIGN KEY (`chapterId`) REFERENCES `chapters`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_commentId_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `notifications_unseen` ON `notifications` (`userId`,`seen`);--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_parentId_comments_id_fk` FOREIGN KEY (`parentId`) REFERENCES `comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `comments_parent` ON `comments` (`parentId`);