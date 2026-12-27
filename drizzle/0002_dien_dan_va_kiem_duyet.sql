CREATE TABLE `flags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`commentId` int,
	`topicId` int,
	`postId` int,
	`reason` enum('spam','xuc-pham','tiet-lo','khac') NOT NULL,
	`resolved` boolean NOT NULL DEFAULT false,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `flags_id` PRIMARY KEY(`id`),
	CONSTRAINT `flags_comment` UNIQUE(`commentId`,`userId`),
	CONSTRAINT `flags_topic` UNIQUE(`topicId`,`userId`),
	CONSTRAINT `flags_post` UNIQUE(`postId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `mod_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorId` int,
	`action` enum('an','hien','bo-qua','cam-viet','cho-viet','ghim','bo-ghim','dong','mo','chuyen-muc','an-truyen','hien-truyen','dau-trang','khoa-tk','mo-tk','doi-vai') NOT NULL,
	`label` varchar(200) NOT NULL,
	`note` varchar(200) NOT NULL DEFAULT '',
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `mod_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `posts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`topicId` int NOT NULL,
	`userId` int NOT NULL,
	`quoteId` int,
	`body` varchar(3000) NOT NULL,
	`hidden` boolean NOT NULL DEFAULT false,
	`editedAt` datetime(3),
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `posts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`board` enum('truyen','tim-truyen','viet','gop-y','thong-bao') NOT NULL,
	`userId` int NOT NULL,
	`storyId` int,
	`title` varchar(120) NOT NULL,
	`body` varchar(5000) NOT NULL,
	`searchText` varchar(130) NOT NULL,
	`pinned` boolean NOT NULL DEFAULT false,
	`closed` boolean NOT NULL DEFAULT false,
	`hidden` boolean NOT NULL DEFAULT false,
	`replyCount` int NOT NULL DEFAULT 0,
	`lastPostAt` datetime(3) NOT NULL DEFAULT (now(3)),
	`editedAt` datetime(3),
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `topics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `notifications` MODIFY COLUMN `kind` enum('chapter','comment','reply','topic','notice') NOT NULL;--> statement-breakpoint
ALTER TABLE `notifications` MODIFY COLUMN `chapterId` int;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('reader','author','admin','mod') NOT NULL DEFAULT 'reader';--> statement-breakpoint
ALTER TABLE `chapters` ADD `updatedAt` datetime(3) DEFAULT (now(3)) NOT NULL;--> statement-breakpoint
ALTER TABLE `notifications` ADD `postId` int;--> statement-breakpoint
ALTER TABLE `notifications` ADD `note` varchar(300) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `mutedUntil` datetime(3);--> statement-breakpoint
ALTER TABLE `flags` ADD CONSTRAINT `flags_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `flags` ADD CONSTRAINT `flags_commentId_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `flags` ADD CONSTRAINT `flags_topicId_topics_id_fk` FOREIGN KEY (`topicId`) REFERENCES `topics`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `flags` ADD CONSTRAINT `flags_postId_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `mod_log` ADD CONSTRAINT `mod_log_actorId_users_id_fk` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `posts` ADD CONSTRAINT `posts_topicId_topics_id_fk` FOREIGN KEY (`topicId`) REFERENCES `topics`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `posts` ADD CONSTRAINT `posts_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `posts` ADD CONSTRAINT `posts_quoteId_posts_id_fk` FOREIGN KEY (`quoteId`) REFERENCES `posts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `topics` ADD CONSTRAINT `topics_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `topics` ADD CONSTRAINT `topics_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `flags_open` ON `flags` (`resolved`);--> statement-breakpoint
CREATE INDEX `mod_log_time` ON `mod_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `posts_topic` ON `posts` (`topicId`,`id`);--> statement-breakpoint
CREATE INDEX `posts_user` ON `posts` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `topics_board` ON `topics` (`board`,`lastPostAt`);--> statement-breakpoint
CREATE INDEX `topics_latest` ON `topics` (`lastPostAt`);--> statement-breakpoint
CREATE INDEX `topics_story` ON `topics` (`storyId`);--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_postId_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `posts`(`id`) ON DELETE cascade ON UPDATE no action;