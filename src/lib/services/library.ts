import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "../db";
import { chapterDays, chapterReads, chapters, comments, progress, reports, shelf, stories, users } from "../db/schema";
import { DONE } from "../domain/reader";
import { day } from "../domain/time";
import { UserError } from "../errors";
import { isPublic } from "./catalog";
import { notifyComment } from "./notify";

async function publicChapter(chapterId: number) {
  const [c] = await db().select({ id: chapters.id, storyId: chapters.storyId, authorId: stories.authorId }).from(chapters)
    .innerJoin(stories, eq(stories.id, chapters.storyId))
    .where(and(eq(chapters.id, chapterId), eq(chapters.status, "published"), isPublic));
  if (!c) throw new UserError("Chương này không còn nữa");
  return c;
}

export async function setShelf(userId: number, storyId: number, on: boolean) {
  if (!on) return void (await db().delete(shelf).where(and(eq(shelf.userId, userId), eq(shelf.storyId, storyId))));
  const [s] = await db().select({ id: stories.id }).from(stories).where(and(eq(stories.id, storyId), isPublic));
  if (!s) throw new UserError("Truyện này không còn nữa");
  await db().insert(shelf).values({ userId, storyId }).onDuplicateKeyUpdate({ set: { storyId } });
}

export async function onShelf(userId: number, storyId: number) {
  return (await db().$count(shelf, and(eq(shelf.userId, userId), eq(shelf.storyId, storyId)))) > 0;
}

const reading = { slug: stories.slug, title: stories.title, scene: stories.scene, author: users.name, chapterCount: stories.chapterCount, finished: stories.finished, id: stories.id, position: chapters.position, percent: progress.percent };

export const shelfOf = (userId: number) =>
  db().select(reading).from(shelf).innerJoin(stories, eq(stories.id, shelf.storyId)).innerJoin(users, eq(users.id, stories.authorId))
    .leftJoin(progress, and(eq(progress.storyId, stories.id), eq(progress.userId, userId))).leftJoin(chapters, eq(chapters.id, progress.chapterId))
    .where(and(eq(shelf.userId, userId), isPublic)).orderBy(desc(shelf.createdAt));

export async function lastReading(userId: number, storyId?: number) {
  const [p] = await db().select(reading).from(progress).innerJoin(stories, eq(stories.id, progress.storyId)).innerJoin(users, eq(users.id, stories.authorId))
    .innerJoin(chapters, eq(chapters.id, progress.chapterId))
    .where(and(eq(progress.userId, userId), eq(chapters.status, "published"), isPublic, storyId ? eq(stories.id, storyId) : undefined))
    .orderBy(desc(progress.updatedAt)).limit(1);
  return p ?? null;
}

export const readChapterIds = async (userId: number, storyId: number) =>
  new Set((await db().select({ id: chapterReads.chapterId }).from(chapterReads).innerJoin(chapters, eq(chapters.id, chapterReads.chapterId))
    .where(and(eq(chapterReads.userId, userId), eq(chapters.storyId, storyId)))).map((r) => r.id));

/** Ghi một lượt mở chương, hoặc một lượt đọc tới cuối. Tác giả tự xem truyện mình thì không tính. */
export async function countRead(chapterId: number, step: "views" | "finishes", userId?: number) {
  const c = await publicChapter(chapterId);
  if (c.authorId === userId) return;
  await db().insert(chapterDays).values({ chapterId, day: day(new Date()), [step]: 1 })
    .onDuplicateKeyUpdate({ set: { [step]: sql`${chapterDays[step]} + 1` } });
  if (step === "views") await db().update(stories).set({ views: sql`${stories.views} + 1` }).where(eq(stories.id, c.storyId));
}

export async function saveProgress(userId: number, chapterId: number, percent: number) {
  const c = await publicChapter(chapterId);
  const row = { chapterId, percent, updatedAt: new Date() };
  await db().insert(progress).values({ userId, storyId: c.storyId, ...row }).onDuplicateKeyUpdate({ set: row });
  if (percent >= DONE) await db().insert(chapterReads).values({ userId, chapterId }).onDuplicateKeyUpdate({ set: { chapterId } });
}

export async function addComment(userId: number, chapterId: number, body: string, replyTo?: number): Promise<number> {
  const { authorId } = await publicChapter(chapterId);
  const [target] = replyTo === undefined ? [] : await db().select({ id: comments.id, parentId: comments.parentId, userId: comments.userId }).from(comments)
    .where(and(eq(comments.id, replyTo), eq(comments.chapterId, chapterId), eq(comments.hidden, false)));
  if (replyTo !== undefined && !target) throw new UserError("Bình luận bạn trả lời không còn nữa");
  const recent = await db().$count(comments, and(eq(comments.userId, userId), gt(comments.createdAt, new Date(Date.now() - 60_000))));
  if (recent >= 5) throw new UserError("Bình luận hơi nhanh, chờ một phút rồi gửi tiếp");
  const [r] = await db().insert(comments).values({ userId, chapterId, body, parentId: target ? (target.parentId ?? target.id) : null, createdAt: new Date() });
  await notifyComment({ id: r.insertId, chapterId, from: userId, authorId, repliedTo: target?.userId });
  return r.insertId;
}

export async function deleteOwnComment(userId: number, commentId: number) {
  await db().delete(comments).where(and(eq(comments.id, commentId), eq(comments.userId, userId)));
}

export async function reportComment(userId: number, commentId: number) {
  const [c] = await db().select({ userId: comments.userId }).from(comments).where(and(eq(comments.id, commentId), eq(comments.hidden, false)));
  if (!c) throw new UserError("Bình luận này không còn nữa");
  if (c.userId === userId) throw new UserError("Không báo cáo được bình luận của mình");
  await db().insert(reports).values({ userId, commentId }).onDuplicateKeyUpdate({ set: { commentId } });
}
