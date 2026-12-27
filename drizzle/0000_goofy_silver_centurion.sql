CREATE TABLE `chapter_reads` (
	`userId` int NOT NULL,
	`chapterId` int NOT NULL,
	CONSTRAINT `chapter_reads_userId_chapterId_pk` PRIMARY KEY(`userId`,`chapterId`)
);
--> statement-breakpoint
CREATE TABLE `chapters` (
	`id` int AUTO_INCREMENT NOT NULL,
	`storyId` int NOT NULL,
	`position` int NOT NULL,
	`title` varchar(120) NOT NULL,
	`body` mediumtext NOT NULL,
	`words` int NOT NULL DEFAULT 0,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`rev` int NOT NULL DEFAULT 1,
	`publishedAt` datetime(3),
	CONSTRAINT `chapters_id` PRIMARY KEY(`id`),
	CONSTRAINT `chapters_story_position` UNIQUE(`storyId`,`position`)
);
--> statement-breakpoint
CREATE TABLE `comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`chapterId` int NOT NULL,
	`userId` int NOT NULL,
	`body` varchar(1000) NOT NULL,
	`hidden` boolean NOT NULL DEFAULT false,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `login_failures` (
	`email` varchar(190) NOT NULL,
	`count` int NOT NULL,
	`resetAt` datetime(3) NOT NULL,
	CONSTRAINT `login_failures_email` PRIMARY KEY(`email`)
);
--> statement-breakpoint
CREATE TABLE `progress` (
	`userId` int NOT NULL,
	`storyId` int NOT NULL,
	`chapterId` int NOT NULL,
	`percent` tinyint NOT NULL,
	`updatedAt` datetime(3) NOT NULL,
	CONSTRAINT `progress_userId_storyId_pk` PRIMARY KEY(`userId`,`storyId`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`commentId` int NOT NULL,
	`userId` int NOT NULL,
	`resolved` boolean NOT NULL DEFAULT false,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `reports_commentId_userId_pk` PRIMARY KEY(`commentId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`tokenHash` char(64) NOT NULL,
	`userId` int NOT NULL,
	`expiresAt` datetime(3) NOT NULL,
	CONSTRAINT `sessions_tokenHash` PRIMARY KEY(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `shelf` (
	`userId` int NOT NULL,
	`storyId` int NOT NULL,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `shelf_userId_storyId_pk` PRIMARY KEY(`userId`,`storyId`)
);
--> statement-breakpoint
CREATE TABLE `stories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(100) NOT NULL,
	`authorId` int NOT NULL,
	`title` varchar(80) NOT NULL,
	`summary` varchar(600) NOT NULL,
	`schedule` varchar(60) NOT NULL DEFAULT '',
	`scene` enum('ga','pho','cao','ma','rua','noi','sao','hong') NOT NULL,
	`finished` boolean NOT NULL DEFAULT false,
	`hidden` boolean NOT NULL DEFAULT false,
	`featured` boolean NOT NULL DEFAULT false,
	`views` int NOT NULL DEFAULT 0,
	`chapterCount` int NOT NULL DEFAULT 0,
	`lastPublishedAt` datetime(3),
	`searchText` varchar(200) NOT NULL,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `stories_id` PRIMARY KEY(`id`),
	CONSTRAINT `stories_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `story_genres` (
	`storyId` int NOT NULL,
	`genre` enum('ky-ao','phieu-luu','hai','di-gioi','doi-thuong','cong-so','bi-an','vien-tuong','tinh-cam','kinh-di') NOT NULL,
	CONSTRAINT `story_genres_storyId_genre_pk` PRIMARY KEY(`storyId`,`genre`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(190) NOT NULL,
	`name` varchar(60) NOT NULL,
	`passwordHash` varchar(200) NOT NULL,
	`role` enum('reader','author','admin') NOT NULL DEFAULT 'reader',
	`locked` boolean NOT NULL DEFAULT false,
	`createdAt` datetime(3) NOT NULL DEFAULT (now(3)),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `chapter_reads` ADD CONSTRAINT `chapter_reads_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapter_reads` ADD CONSTRAINT `chapter_reads_chapterId_chapters_id_fk` FOREIGN KEY (`chapterId`) REFERENCES `chapters`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `chapters` ADD CONSTRAINT `chapters_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_chapterId_chapters_id_fk` FOREIGN KEY (`chapterId`) REFERENCES `chapters`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `progress` ADD CONSTRAINT `progress_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `progress` ADD CONSTRAINT `progress_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `progress` ADD CONSTRAINT `progress_chapterId_chapters_id_fk` FOREIGN KEY (`chapterId`) REFERENCES `chapters`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reports` ADD CONSTRAINT `reports_commentId_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reports` ADD CONSTRAINT `reports_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shelf` ADD CONSTRAINT `shelf_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shelf` ADD CONSTRAINT `shelf_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stories` ADD CONSTRAINT `stories_authorId_users_id_fk` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `story_genres` ADD CONSTRAINT `story_genres_storyId_stories_id_fk` FOREIGN KEY (`storyId`) REFERENCES `stories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `comments_chapter` ON `comments` (`chapterId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`userId`);--> statement-breakpoint
CREATE INDEX `stories_author` ON `stories` (`authorId`);--> statement-breakpoint
CREATE INDEX `stories_latest` ON `stories` (`lastPublishedAt`);--> statement-breakpoint
CREATE INDEX `story_genres_genre` ON `story_genres` (`genre`);