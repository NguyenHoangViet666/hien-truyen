import { sql } from "drizzle-orm";
import { boolean, char, date, datetime, index, int, mediumtext, mysqlEnum, mysqlTable, primaryKey, tinyint, uniqueIndex, varchar, type AnyMySqlColumn } from "drizzle-orm/mysql-core";
import { GENRE_KEYS, SCENE_KEYS, type Genre, type Scene } from "../domain/catalog";

const id = () => int().autoincrement().primaryKey();
const created = () => datetime({ mode: "date", fsp: 3 }).notNull().default(sql`(now(3))`);

export const users = mysqlTable("users", {
  id: id(),
  email: varchar({ length: 190 }).notNull(),
  name: varchar({ length: 60 }).notNull(),
  /** Vài dòng giới thiệu, hiện ở trang tác giả. */
  bio: varchar({ length: 300 }).notNull().default(""),
  passwordHash: varchar({ length: 200 }).notNull(),
  role: mysqlEnum(["reader", "author", "admin"]).notNull().default("reader"),
  locked: boolean().notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("users_email").on(t.email)]);

/** Chỉ lưu bản băm của mã phiên, lộ database cũng không đăng nhập được. */
export const sessions = mysqlTable("sessions", {
  tokenHash: char({ length: 64 }).primaryKey(),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: datetime({ mode: "date", fsp: 3 }).notNull(),
}, (t) => [index("sessions_user").on(t.userId)]);

export const loginFailures = mysqlTable("login_failures", {
  email: varchar({ length: 190 }).primaryKey(),
  count: int().notNull(),
  resetAt: datetime({ mode: "date", fsp: 3 }).notNull(),
});

export const stories = mysqlTable("stories", {
  id: id(),
  slug: varchar({ length: 100 }).notNull(),
  authorId: int().notNull().references(() => users.id),
  title: varchar({ length: 80 }).notNull(),
  summary: varchar({ length: 600 }).notNull(),
  schedule: varchar({ length: 60 }).notNull().default(""),
  scene: mysqlEnum(SCENE_KEYS as [Scene, ...Scene[]]).notNull(),
  finished: boolean().notNull().default(false),
  /** Quản trị ẩn khỏi trang công khai. */
  hidden: boolean().notNull().default(false),
  featured: boolean().notNull().default(false),
  views: int().notNull().default(0),
  /** Số chương đã đăng và lần đăng gần nhất, cập nhật trong cùng transaction với chương. */
  chapterCount: int().notNull().default(0),
  lastPublishedAt: datetime({ mode: "date", fsp: 3 }),
  searchText: varchar({ length: 200 }).notNull(),
  createdAt: created(),
}, (t) => [uniqueIndex("stories_slug").on(t.slug), index("stories_author").on(t.authorId), index("stories_latest").on(t.lastPublishedAt)]);

export const storyGenres = mysqlTable("story_genres", {
  storyId: int().notNull().references(() => stories.id, { onDelete: "cascade" }),
  genre: mysqlEnum(GENRE_KEYS as [Genre, ...Genre[]]).notNull(),
}, (t) => [primaryKey({ columns: [t.storyId, t.genre] }), index("story_genres_genre").on(t.genre)]);

export const chapters = mysqlTable("chapters", {
  id: id(),
  storyId: int().notNull().references(() => stories.id, { onDelete: "cascade" }),
  position: int().notNull(),
  title: varchar({ length: 120 }).notNull(),
  body: mediumtext().notNull(),
  words: int().notNull().default(0),
  status: mysqlEnum(["draft", "published"]).notNull().default("draft"),
  /** Tăng mỗi lần lưu, để hai tab mở cùng chương không ghi đè nhau. */
  rev: int().notNull().default(1),
  publishedAt: datetime({ mode: "date", fsp: 3 }),
}, (t) => [uniqueIndex("chapters_story_position").on(t.storyId, t.position)]);

export const shelf = mysqlTable("shelf", {
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  storyId: int().notNull().references(() => stories.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.storyId] })]);

/** Chỗ đang đọc dở, mỗi truyện một dòng. */
export const progress = mysqlTable("progress", {
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  storyId: int().notNull().references(() => stories.id, { onDelete: "cascade" }),
  chapterId: int().notNull().references(() => chapters.id, { onDelete: "cascade" }),
  percent: tinyint().notNull(),
  updatedAt: datetime({ mode: "date", fsp: 3 }).notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.storyId] })]);

export const chapterReads = mysqlTable("chapter_reads", {
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  chapterId: int().notNull().references(() => chapters.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.chapterId] })]);

export const comments = mysqlTable("comments", {
  id: id(),
  chapterId: int().notNull().references(() => chapters.id, { onDelete: "cascade" }),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Bình luận gốc mà dòng này trả lời. Chỉ có một tầng: trả lời một câu trả lời vẫn gắn vào gốc. */
  parentId: int().references((): AnyMySqlColumn => comments.id, { onDelete: "cascade" }),
  body: varchar({ length: 1000 }).notNull(),
  hidden: boolean().notNull().default(false),
  createdAt: created(),
}, (t) => [index("comments_chapter").on(t.chapterId, t.createdAt), index("comments_parent").on(t.parentId)]);

export const reports = mysqlTable("reports", {
  commentId: int().notNull().references(() => comments.id, { onDelete: "cascade" }),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  resolved: boolean().notNull().default(false),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.commentId, t.userId] })]);

/** ref là "chuong:12" hoặc "binh-luan:34". Mỗi người chỉ nhận một thông báo cho mỗi ref, gỡ rồi đăng lại chương cũng không báo hai lần. */
export const notifications = mysqlTable("notifications", {
  id: id(),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: mysqlEnum(["chapter", "comment", "reply"]).notNull(),
  ref: varchar({ length: 40 }).notNull(),
  chapterId: int().notNull().references(() => chapters.id, { onDelete: "cascade" }),
  commentId: int().references(() => comments.id, { onDelete: "cascade" }),
  seen: boolean().notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("notifications_once").on(t.userId, t.ref), index("notifications_unseen").on(t.userId, t.seen)]);

/** Lượt mở và lượt đọc hết của từng chương, gộp theo ngày giờ Việt Nam. */
export const chapterDays = mysqlTable("chapter_days", {
  chapterId: int().notNull().references(() => chapters.id, { onDelete: "cascade" }),
  day: date({ mode: "string" }).notNull(),
  views: int().notNull().default(0),
  finishes: int().notNull().default(0),
}, (t) => [primaryKey({ columns: [t.chapterId, t.day] })]);

export type User = typeof users.$inferSelect;
export type Role = User["role"];
