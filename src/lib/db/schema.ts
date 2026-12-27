import { sql } from "drizzle-orm";
import { boolean, char, date, datetime, index, int, mediumtext, mysqlEnum, mysqlTable, primaryKey, tinyint, uniqueIndex, varchar, type AnyMySqlColumn } from "drizzle-orm/mysql-core";
import { GENRE_KEYS, SCENE_KEYS, type Genre, type Scene } from "../domain/catalog";
import { BOARD_KEYS, LOG_KEYS, REASON_KEYS, type Board, type LogAction, type Reason } from "../domain/forum";

const id = () => int().autoincrement().primaryKey();
const created = () => datetime({ mode: "date", fsp: 3 }).notNull().default(sql`(now(3))`);

export const users = mysqlTable("users", {
  id: id(),
  email: varchar({ length: 190 }).notNull(),
  name: varchar({ length: 60 }).notNull(),
  /** Vài dòng giới thiệu, hiện ở trang tác giả. */
  bio: varchar({ length: 300 }).notNull().default(""),
  passwordHash: varchar({ length: 200 }).notNull(),
  role: mysqlEnum(["reader", "author", "admin", "mod"]).notNull().default("reader"),
  locked: boolean().notNull().default(false),
  /** Còn hạn thì đọc được nhưng không bình luận hay viết ở diễn đàn được. */
  mutedUntil: datetime({ mode: "date", fsp: 3 }),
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
  updatedAt: created(),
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

/** Chủ đề ở diễn đàn. storyId: truyện đang được bàn tới, có thể không có. */
export const topics = mysqlTable("topics", {
  id: id(),
  board: mysqlEnum(BOARD_KEYS as [Board, ...Board[]]).notNull(),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  storyId: int().references(() => stories.id, { onDelete: "set null" }),
  title: varchar({ length: 120 }).notNull(),
  body: varchar({ length: 5000 }).notNull(),
  searchText: varchar({ length: 130 }).notNull(),
  pinned: boolean().notNull().default(false),
  /** Đóng: đọc được, không trả lời thêm được. */
  closed: boolean().notNull().default(false),
  hidden: boolean().notNull().default(false),
  /** Số trả lời đang hiện và giờ của trả lời mới nhất, cập nhật trong cùng transaction với bảng posts. */
  replyCount: int().notNull().default(0),
  lastPostAt: created(),
  editedAt: datetime({ mode: "date", fsp: 3 }),
  createdAt: created(),
}, (t) => [index("topics_board").on(t.board, t.lastPostAt), index("topics_latest").on(t.lastPostAt), index("topics_story").on(t.storyId)]);

export const posts = mysqlTable("posts", {
  id: id(),
  topicId: int().notNull().references(() => topics.id, { onDelete: "cascade" }),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  quoteId: int().references((): AnyMySqlColumn => posts.id, { onDelete: "set null" }),
  body: varchar({ length: 3000 }).notNull(),
  hidden: boolean().notNull().default(false),
  editedAt: datetime({ mode: "date", fsp: 3 }),
  createdAt: created(),
}, (t) => [index("posts_topic").on(t.topicId, t.id), index("posts_user").on(t.userId, t.createdAt)]);

/** Báo cáo của độc giả. Mỗi dòng trỏ tới đúng một trong ba: bình luận, chủ đề, trả lời. */
export const flags = mysqlTable("flags", {
  id: id(),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  commentId: int().references(() => comments.id, { onDelete: "cascade" }),
  topicId: int().references(() => topics.id, { onDelete: "cascade" }),
  postId: int().references(() => posts.id, { onDelete: "cascade" }),
  reason: mysqlEnum(REASON_KEYS as [Reason, ...Reason[]]).notNull(),
  resolved: boolean().notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("flags_comment").on(t.commentId, t.userId), uniqueIndex("flags_topic").on(t.topicId, t.userId), uniqueIndex("flags_post").on(t.postId, t.userId), index("flags_open").on(t.resolved)]);

/** Nhật ký kiểm duyệt. Chép lại tên và lý do lúc đó, để nội dung bị xóa rồi vẫn tra được. */
export const modLog = mysqlTable("mod_log", {
  id: id(),
  actorId: int().references(() => users.id, { onDelete: "set null" }),
  action: mysqlEnum(LOG_KEYS as [LogAction, ...LogAction[]]).notNull(),
  label: varchar({ length: 200 }).notNull(),
  note: varchar({ length: 200 }).notNull().default(""),
  createdAt: created(),
}, (t) => [index("mod_log_time").on(t.createdAt)]);

/** ref là "chuong:12", "binh-luan:34" hoặc "bai:56". Mỗi người chỉ nhận một thông báo cho mỗi ref, gỡ rồi đăng lại chương cũng không báo hai lần. */
export const notifications = mysqlTable("notifications", {
  id: id(),
  userId: int().notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: mysqlEnum(["chapter", "comment", "reply", "topic", "notice"]).notNull(),
  ref: varchar({ length: 40 }).notNull(),
  chapterId: int().references(() => chapters.id, { onDelete: "cascade" }),
  commentId: int().references(() => comments.id, { onDelete: "cascade" }),
  postId: int().references(() => posts.id, { onDelete: "cascade" }),
  /** Lời nhắn từ ban quản trị, chỉ dùng cho kind notice. */
  note: varchar({ length: 300 }).notNull().default(""),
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
