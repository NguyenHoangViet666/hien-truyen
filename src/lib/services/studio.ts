import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, isNull, ne, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db, transaction, type Tx } from "../db";
import { chapters, comments, stories, storyGenres, users } from "../db/schema";
import type { Genre, Scene } from "../domain/catalog";
import { swapTarget, whyNotPublish, whyNotUnpublish } from "../domain/chapters";
import { countWords, plain, slugify } from "../domain/text";
import { UserError } from "../errors";
import type { SessionUser } from "./auth";
import { isPublic } from "./catalog";
import { notifyChapter } from "./notify";

export type StoryInput = { title: string; summary: string; schedule: string; scene: Scene; finished: boolean; genres: Genre[] };
type Author = Pick<SessionUser, "id" | "name">;

/** Khóa dòng truyện, để hai thao tác đăng hoặc xếp chương cùng lúc phải chờ nhau. */
async function ownStory(tx: Tx, user: Author, storyId: number) {
  const [s] = await tx.select().from(stories).where(and(eq(stories.id, storyId), eq(stories.authorId, user.id))).for("update");
  if (!s) throw new UserError("Không tìm thấy truyện này trong bàn viết của bạn");
  return s;
}
const slots = (tx: Tx, storyId: number) =>
  tx.select({ id: chapters.id, position: chapters.position, status: chapters.status }).from(chapters).where(eq(chapters.storyId, storyId)).orderBy(asc(chapters.position));

async function setGenres(tx: Tx, storyId: number, genres: Genre[]) {
  await tx.delete(storyGenres).where(eq(storyGenres.storyId, storyId));
  if (genres.length) await tx.insert(storyGenres).values([...new Set(genres)].map((genre) => ({ storyId, genre })));
}

/** Đếm lại số chương đã đăng và giờ đăng gần nhất từ chính bảng chương. */
async function recount(tx: Tx, storyId: number) {
  const [r] = await tx.select({ n: sql<number>`count(*)`.mapWith(Number), last: sql<Date | null>`max(${chapters.publishedAt})`.mapWith(chapters.publishedAt) })
    .from(chapters).where(and(eq(chapters.storyId, storyId), eq(chapters.status, "published")));
  await tx.update(stories).set({ chapterCount: r!.n, lastPublishedAt: r!.last }).where(eq(stories.id, storyId));
}

export const myStories = (user: Author) =>
  db().select({ id: stories.id, slug: stories.slug, title: stories.title, scene: stories.scene, chapterCount: stories.chapterCount, views: stories.views, hidden: stories.hidden,
    drafts: sql<number>`count(${chapters.id})`.mapWith(Number) })
    .from(stories).leftJoin(chapters, and(eq(chapters.storyId, stories.id), eq(chapters.status, "draft"))).where(eq(stories.authorId, user.id)).groupBy(stories.id).orderBy(desc(stories.id));

/** Bản nháp vừa sửa gần đây, để vào là viết tiếp được ngay. */
export const recentDrafts = (user: Author, limit: number) =>
  db().select({ id: chapters.id, storyId: stories.id, story: stories.title, scene: stories.scene, position: chapters.position, title: chapters.title, words: chapters.words, updatedAt: chapters.updatedAt })
    .from(chapters).innerJoin(stories, eq(stories.id, chapters.storyId)).where(and(eq(stories.authorId, user.id), eq(chapters.status, "draft"))).orderBy(desc(chapters.updatedAt), desc(chapters.id)).limit(limit);

/** Bình luận của độc giả ở mọi truyện của tác giả. waiting: chỉ lấy câu tác giả chưa trả lời. */
export async function inbox(user: Author, waiting: boolean, page = 1, size = 20) {
  const mine = alias(comments, "tac_gia_dap");
  const where = and(eq(stories.authorId, user.id), isNull(comments.parentId), eq(comments.hidden, false), ne(comments.userId, user.id), isPublic, eq(chapters.status, "published"),
    waiting ? notExists(db().select({ x: sql`1` }).from(mine).where(and(eq(mine.parentId, comments.id), eq(mine.userId, user.id)))) : undefined);
  const all = () => db().select({ id: comments.id, body: comments.body, createdAt: comments.createdAt, userId: comments.userId, name: users.name, chapterId: chapters.id, position: chapters.position, chapter: chapters.title, slug: stories.slug, story: stories.title, scene: stories.scene })
    .from(comments).innerJoin(users, eq(users.id, comments.userId)).innerJoin(chapters, eq(chapters.id, comments.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId)).where(where).$dynamic();
  const [items, [r]] = await Promise.all([
    all().orderBy(desc(comments.createdAt), desc(comments.id)).limit(size).offset((Math.max(1, page) - 1) * size),
    db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(comments).innerJoin(chapters, eq(chapters.id, comments.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId)).where(where),
  ]);
  return { items, total: r!.n, pages: Math.max(1, Math.ceil(r!.n / size)) };
}

export async function myStory(user: Author, storyId: number) {
  const [s] = await db().select().from(stories).where(and(eq(stories.id, storyId), eq(stories.authorId, user.id)));
  if (!s) return null;
  const [genres, list] = await Promise.all([
    db().select({ genre: storyGenres.genre }).from(storyGenres).where(eq(storyGenres.storyId, storyId)),
    db().select({ id: chapters.id, position: chapters.position, title: chapters.title, status: chapters.status, words: chapters.words }).from(chapters).where(eq(chapters.storyId, storyId)).orderBy(asc(chapters.position)),
  ]);
  return { ...s, genres: genres.map((g) => g.genre), chapters: list };
}

export async function myChapter(user: Author, chapterId: number) {
  const [c] = await db().select({ id: chapters.id, storyId: chapters.storyId, position: chapters.position, title: chapters.title, body: chapters.body, status: chapters.status, rev: chapters.rev, storyTitle: stories.title, slug: stories.slug })
    .from(chapters).innerJoin(stories, eq(stories.id, chapters.storyId)).where(and(eq(chapters.id, chapterId), eq(stories.authorId, user.id)));
  return c ?? null;
}

export const searchText = (title: string, author: string) => plain(`${title} ${author}`).slice(0, 200);

export async function createStory(user: Author, input: StoryInput) {
  const { genres, ...rest } = input;
  return transaction(async (tx) => {
    const base = slugify(input.title);
    const taken = (await tx.$count(stories, eq(stories.slug, base))) > 0;
    const slug = taken ? `${base}-${randomBytes(3).toString("hex")}` : base;
    const [r] = await tx.insert(stories).values({ ...rest, slug, authorId: user.id, searchText: searchText(input.title, user.name) });
    await setGenres(tx, r.insertId, genres);
    return r.insertId;
  });
}

/** Đổi tên truyện không đổi slug, link đã chia sẻ vẫn dùng được. */
export async function updateStory(user: Author, storyId: number, input: StoryInput) {
  const { genres, ...rest } = input;
  await transaction(async (tx) => {
    await ownStory(tx, user, storyId);
    await tx.update(stories).set({ ...rest, searchText: searchText(input.title, user.name) }).where(eq(stories.id, storyId));
    await setGenres(tx, storyId, genres);
  });
}

export async function deleteStory(user: Author, storyId: number) {
  await transaction(async (tx) => {
    const s = await ownStory(tx, user, storyId);
    if (s.chapterCount > 0) throw new UserError("Truyện đã có chương đăng. Gỡ hết chương rồi mới xóa được");
    await tx.delete(stories).where(eq(stories.id, storyId));
  });
}

export async function createChapter(user: Author, storyId: number, title: string) {
  return transaction(async (tx) => {
    await ownStory(tx, user, storyId);
    const position = (await slots(tx, storyId)).length + 1;
    const [r] = await tx.insert(chapters).values({ storyId, position, title, body: "", updatedAt: new Date() });
    return r.insertId;
  });
}

/** Lưu khi rev còn khớp. Lệch nghĩa là chương đã được sửa ở nơi khác. */
export async function saveChapter(user: Author, chapterId: number, input: { title: string; body: string; rev: number }) {
  const c = await myChapter(user, chapterId);
  if (!c) throw new UserError("Không tìm thấy chương này trong bàn viết của bạn");
  if (c.status === "published" && !input.body.trim()) throw new UserError("Chương đã đăng không được để trống");
  const [r] = await db().update(chapters).set({ title: input.title, body: input.body, words: countWords(input.body), rev: input.rev + 1, updatedAt: new Date() })
    .where(and(eq(chapters.id, chapterId), eq(chapters.rev, input.rev)));
  if (!r.affectedRows) throw new UserError("Chương này vừa được sửa ở tab khác. Chép phần đang viết ra rồi tải lại trang");
  return input.rev + 1;
}

async function chapterStep<T>(user: Author, chapterId: number, step: (tx: Tx, storyId: number, all: Awaited<ReturnType<typeof slots>>) => Promise<T>) {
  const c = await myChapter(user, chapterId);
  if (!c) throw new UserError("Không tìm thấy chương này trong bàn viết của bạn");
  return transaction(async (tx) => {
    await ownStory(tx, user, c.storyId);
    return step(tx, c.storyId, await slots(tx, c.storyId));
  });
}

export const publishChapter = (user: Author, chapterId: number) =>
  chapterStep(user, chapterId, async (tx, storyId, all) => {
    const [c] = await tx.select({ body: chapters.body }).from(chapters).where(eq(chapters.id, chapterId));
    const why = whyNotPublish(all, chapterId, c?.body ?? "");
    if (why) throw new UserError(why);
    await tx.update(chapters).set({ status: "published", publishedAt: new Date() }).where(eq(chapters.id, chapterId));
    await recount(tx, storyId);
    await notifyChapter(tx, storyId, chapterId);
  });

export const unpublishChapter = (user: Author, chapterId: number) =>
  chapterStep(user, chapterId, async (tx, storyId, all) => {
    const why = whyNotUnpublish(all, chapterId);
    if (why) throw new UserError(why);
    await tx.update(chapters).set({ status: "draft", publishedAt: null }).where(eq(chapters.id, chapterId));
    await recount(tx, storyId);
  });

export const deleteChapter = (user: Author, chapterId: number) =>
  chapterStep(user, chapterId, async (tx, storyId, all) => {
    const c = all.find((x) => x.id === chapterId);
    if (!c || c.status === "published") throw new UserError("Gỡ chương xuống trước rồi mới xóa được");
    await tx.delete(chapters).where(eq(chapters.id, chapterId));
    await tx.update(chapters).set({ position: sql`${chapters.position} - 1` }).where(and(eq(chapters.storyId, storyId), gt(chapters.position, c.position))).orderBy(asc(chapters.position));
  });

export const moveChapter = (user: Author, chapterId: number, dir: -1 | 1) =>
  chapterStep(user, chapterId, async (tx, _storyId, all) => {
    const c = all.find((x) => x.id === chapterId)!;
    const t = swapTarget(all, chapterId, dir);
    if (!t) throw new UserError("Chỉ đổi chỗ được giữa hai bản nháp liền nhau");
    await tx.update(chapters).set({ position: 0 }).where(eq(chapters.id, c.id));
    await tx.update(chapters).set({ position: c.position }).where(eq(chapters.id, t.id));
    await tx.update(chapters).set({ position: t.position }).where(eq(chapters.id, c.id));
  });

