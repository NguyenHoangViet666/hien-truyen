import { and, desc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db, type Tx } from "../db";
import { chapters, comments, notifications, shelf, stories, users } from "../db/schema";
import { isPublic } from "./catalog";

/** Báo chương mới cho mọi người đang cất truyện trong tủ. Chạy chung transaction với việc đăng chương. */
export const notifyChapter = (tx: Tx, storyId: number, chapterId: number) =>
  tx.execute(sql`insert ignore into ${notifications} (userId, kind, ref, chapterId)
    select ${shelf.userId}, 'chapter', ${`chuong:${chapterId}`}, ${chapterId} from ${shelf} inner join ${stories} on ${stories.id} = ${shelf.storyId}
    where ${shelf.storyId} = ${storyId} and ${shelf.userId} <> ${stories.authorId}`);

/** Người được trả lời nhận "trả lời", tác giả nhận "bình luận". Không ai nhận hai lần, không ai nhận tin của chính mình. */
export async function notifyComment(c: { id: number; chapterId: number; from: number; authorId: number; repliedTo?: number }) {
  const to = new Map<number, "comment" | "reply">([[c.authorId, "comment"]]);
  if (c.repliedTo !== undefined) to.set(c.repliedTo, "reply");
  to.delete(c.from);
  if (to.size) await db().insert(notifications).values([...to].map(([userId, kind]) => ({ userId, kind, ref: `binh-luan:${c.id}`, chapterId: c.chapterId, commentId: c.id })));
}

const visible = (userId: number) => and(eq(notifications.userId, userId), isPublic, eq(chapters.status, "published"), or(isNull(notifications.commentId), eq(comments.hidden, false)));

export async function unseenCount(userId: number): Promise<number> {
  const [r] = await db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(notifications)
    .innerJoin(chapters, eq(chapters.id, notifications.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId)).leftJoin(comments, eq(comments.id, notifications.commentId))
    .where(and(visible(userId), eq(notifications.seen, false)));
  return r!.n;
}

export function notificationsOf(userId: number, limit = 50) {
  const from = alias(users, "nguoi_gui");
  return db().select({ id: notifications.id, kind: notifications.kind, seen: notifications.seen, createdAt: notifications.createdAt, commentId: notifications.commentId,
    slug: stories.slug, story: stories.title, scene: stories.scene, position: chapters.position, chapter: chapters.title, name: from.name, body: comments.body })
    .from(notifications).innerJoin(chapters, eq(chapters.id, notifications.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId))
    .leftJoin(comments, eq(comments.id, notifications.commentId)).leftJoin(from, eq(from.id, comments.userId))
    .where(visible(userId)).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(limit);
}

/** Chỉ đánh dấu tới dòng mới nhất đã hiện ra, tin tới sau đó vẫn còn mới. */
export const markSeen = (userId: number, upTo: number) =>
  db().update(notifications).set({ seen: true }).where(and(eq(notifications.userId, userId), eq(notifications.seen, false), lte(notifications.id, upTo)));
