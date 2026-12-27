import { and, desc, eq, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db, type Tx } from "../db";
import { chapters, comments, notifications, posts, shelf, stories, topics, users } from "../db/schema";
import { isPublic } from "./catalog";

/** Báo chương mới cho mọi người đang cất truyện trong tủ. Chạy chung transaction với việc đăng chương. */
export const notifyChapter = (tx: Tx, storyId: number, chapterId: number) =>
  tx.execute(sql`insert ignore into ${notifications} (userId, kind, ref, chapterId)
    select ${shelf.userId}, 'chapter', ${`chuong:${chapterId}`}, ${chapterId} from ${shelf} inner join ${stories} on ${stories.id} = ${shelf.storyId}
    where ${shelf.storyId} = ${storyId} and ${shelf.userId} <> ${stories.authorId}`);

/** Chủ bài nhận một tin, người được trả lời nhận một tin. Không ai nhận hai lần, không ai nhận tin của chính mình. */
function receivers<K extends string>(owner: { id: number; kind: K }, from: number, repliedTo?: number) {
  const to = new Map<number, K | "reply">([[owner.id, owner.kind]]);
  if (repliedTo !== undefined) to.set(repliedTo, "reply");
  to.delete(from);
  return [...to].map(([userId, kind]) => ({ userId, kind }));
}
export async function notifyComment(c: { id: number; chapterId: number; from: number; authorId: number; repliedTo?: number }) {
  const to = receivers({ id: c.authorId, kind: "comment" }, c.from, c.repliedTo);
  if (to.length) await db().insert(notifications).values(to.map((r) => ({ ...r, ref: `binh-luan:${c.id}`, chapterId: c.chapterId, commentId: c.id })));
}
export async function notifyPost(tx: Tx, p: { id: number; from: number; ownerId: number; repliedTo?: number }) {
  const to = receivers({ id: p.ownerId, kind: "topic" }, p.from, p.repliedTo);
  if (to.length) await tx.insert(notifications).values(to.map((r) => ({ ...r, ref: `bai:${p.id}`, postId: p.id })));
}

/** Trả lời này là trả lời đang hiện thứ mấy trong chủ đề. */
export const nthPost = () => {
  const p = alias(posts, "truoc_no");
  return sql<number>`(select count(*) from ${posts} ${sql.identifier("truoc_no")} where ${p.topicId} = ${posts.topicId} and ${p.hidden} = false and ${p.id} <= ${posts.id})`.mapWith(Number);
};

/** Lời nhắn từ ban quản trị. Cùng một việc nhắn lại thì thay lời cũ và nổi lên thành tin mới. */
export async function notice(tx: Tx, userId: number, ref: string, note: string) {
  await dropNotice(tx, userId, ref);
  await tx.insert(notifications).values({ userId, kind: "notice", ref, note: note.slice(0, 300), createdAt: new Date() });
}
export const dropNotice = (tx: Tx, userId: number, ref: string) => tx.delete(notifications).where(and(eq(notifications.userId, userId), eq(notifications.ref, ref)));

/** Chỉ hiện tin mà bấm vào còn xem được. */
const visible = (userId: number) => and(eq(notifications.userId, userId), or(
  eq(notifications.kind, "notice"),
  and(isNotNull(notifications.chapterId), isPublic, eq(chapters.status, "published"), or(isNull(notifications.commentId), eq(comments.hidden, false))),
  and(isNotNull(notifications.postId), eq(posts.hidden, false), eq(topics.hidden, false)),
));

export async function unseenCount(userId: number): Promise<number> {
  const [r] = await db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(notifications)
    .leftJoin(chapters, eq(chapters.id, notifications.chapterId)).leftJoin(stories, eq(stories.id, chapters.storyId)).leftJoin(comments, eq(comments.id, notifications.commentId))
    .leftJoin(posts, eq(posts.id, notifications.postId)).leftJoin(topics, eq(topics.id, posts.topicId))
    .where(and(visible(userId), eq(notifications.seen, false)));
  return r!.n;
}

export async function notificationsOf(userId: number, limit = 50) {
  const from = alias(users, "nguoi_gui");
  const list = await db().select({ id: notifications.id, kind: notifications.kind, seen: notifications.seen, createdAt: notifications.createdAt, note: notifications.note, commentId: notifications.commentId, postId: notifications.postId,
    slug: stories.slug, story: stories.title, scene: stories.scene, position: chapters.position, chapter: chapters.title, topicId: topics.id, topic: topics.title,
    from: from.id, name: from.name, body: sql<string | null>`coalesce(${comments.body}, ${posts.body})` })
    .from(notifications).leftJoin(chapters, eq(chapters.id, notifications.chapterId)).leftJoin(stories, eq(stories.id, chapters.storyId)).leftJoin(comments, eq(comments.id, notifications.commentId))
    .leftJoin(posts, eq(posts.id, notifications.postId)).leftJoin(topics, eq(topics.id, posts.topicId)).leftJoin(from, eq(from.id, sql`coalesce(${comments.userId}, ${posts.userId})`))
    .where(visible(userId)).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(limit);
  const ids = list.flatMap((r) => r.postId ?? []);
  const nth = new Map(ids.length ? (await db().select({ id: posts.id, nth: nthPost() }).from(posts).innerJoin(topics, eq(topics.id, posts.topicId)).where(inArray(posts.id, ids))).map((p) => [p.id, p.nth]) : []);
  return list.map((r) => ({ ...r, nth: r.postId ? (nth.get(r.postId) ?? 1) : 0 }));
}

/** Chỉ đánh dấu tới dòng mới nhất đã hiện ra, tin tới sau đó vẫn còn mới. */
export const markSeen = (userId: number, upTo: number) =>
  db().update(notifications).set({ seen: true }).where(and(eq(notifications.userId, userId), eq(notifications.seen, false), lte(notifications.id, upTo)));
