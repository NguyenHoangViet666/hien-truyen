import { and, asc, desc, eq, exists, inArray, isNotNull, isNull, like, ne, sql, type SQL } from "drizzle-orm";
import { db } from "../db";
import { chapters, comments, stories, storyGenres, users } from "../db/schema";
import type { Genre } from "../domain/catalog";
import { plain } from "../domain/text";

const card = {
  id: stories.id, slug: stories.slug, title: stories.title, scene: stories.scene, author: users.name, authorId: stories.authorId,
  summary: stories.summary, chapterCount: stories.chapterCount, finished: stories.finished, lastPublishedAt: stories.lastPublishedAt,
};
export type StoryCard = { [K in keyof typeof card]: (typeof card)[K]["_"]["data"] } & { lastPublishedAt: Date | null };

/** Điều kiện duy nhất quyết định một truyện có hiện ra ngoài hay không. */
export const isPublic = and(eq(stories.hidden, false), isNotNull(stories.lastPublishedAt)) as SQL;
const cards = () => db().select(card).from(stories).innerJoin(users, eq(users.id, stories.authorId)).$dynamic();

export const PAGE_SIZE = 12;
export type Filter = { q?: string; genre?: Genre; state?: "ra" | "xong"; sort?: "moi" | "doc"; page?: number };

export async function searchStories(f: Filter, pageSize = PAGE_SIZE) {
  const where: SQL[] = [isPublic];
  const q = plain(f.q ?? "").trim();
  if (q) where.push(like(stories.searchText, `%${q.replace(/[\\%_]/g, "\\$&")}%`));
  if (f.genre) where.push(exists(db().select({ x: sql`1` }).from(storyGenres).where(and(eq(storyGenres.storyId, stories.id), eq(storyGenres.genre, f.genre)))));
  if (f.state) where.push(eq(stories.finished, f.state === "xong"));
  const order = f.sort === "doc" ? [desc(stories.views), desc(stories.id)] : [desc(stories.lastPublishedAt), desc(stories.id)];
  const [items, total] = await Promise.all([
    cards().where(and(...where)).orderBy(...order).limit(pageSize).offset((Math.max(1, f.page ?? 1) - 1) * pageSize),
    db().$count(stories, and(...where)),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Truyện được quản trị chọn cho đầu trang chủ, không có thì lấy truyện mới cập nhật nhất. */
export async function featuredStory() {
  const [s] = await cards().where(isPublic).orderBy(desc(stories.featured), desc(stories.lastPublishedAt)).limit(1);
  return s ?? null;
}

export const latestChapters = (limit: number) =>
  db().select({ ...card, chapterTitle: chapters.title, publishedAt: chapters.publishedAt })
    .from(stories).innerJoin(users, eq(users.id, stories.authorId))
    .innerJoin(chapters, and(eq(chapters.storyId, stories.id), eq(chapters.position, stories.chapterCount)))
    .where(isPublic).orderBy(desc(stories.lastPublishedAt)).limit(limit);

export async function storyBySlug(slug: string) {
  const [s] = await db().select({ ...card, schedule: stories.schedule })
    .from(stories).innerJoin(users, eq(users.id, stories.authorId)).where(and(eq(stories.slug, slug), isPublic));
  if (!s) return null;
  const [genres, list] = await Promise.all([
    db().select({ genre: storyGenres.genre }).from(storyGenres).where(eq(storyGenres.storyId, s.id)),
    db().select({ id: chapters.id, position: chapters.position, title: chapters.title, words: chapters.words })
      .from(chapters).where(and(eq(chapters.storyId, s.id), eq(chapters.status, "published"))).orderBy(asc(chapters.position)),
  ]);
  return { ...s, genres: genres.map((g) => g.genre), chapters: list };
}
export type StoryDetail = NonNullable<Awaited<ReturnType<typeof storyBySlug>>>;

export async function chapterBody(id: number) {
  const [c] = await db().select({ body: chapters.body }).from(chapters).where(and(eq(chapters.id, id), eq(chapters.status, "published")));
  return c?.body ?? null;
}

export async function similarStories(s: { id: number; genres: Genre[] }, limit = 4) {
  const shared = s.genres.length
    ? sql`(select count(*) from ${storyGenres} where ${storyGenres.storyId} = ${stories.id} and ${inArray(storyGenres.genre, s.genres)})`
    : sql`0`;
  return cards().where(and(isPublic, ne(stories.id, s.id))).orderBy(desc(shared), desc(stories.lastPublishedAt)).limit(limit);
}

export async function authorPage(id: number) {
  const [u] = await db().select({ id: users.id, name: users.name, bio: users.bio }).from(users).where(eq(users.id, id));
  if (!u) return null;
  const list = await cards().where(and(isPublic, eq(stories.authorId, id))).orderBy(desc(stories.lastPublishedAt));
  return list.length ? { ...u, stories: list } : null;
}

const commentRow = { id: comments.id, parentId: comments.parentId, body: comments.body, createdAt: comments.createdAt, userId: comments.userId, name: users.name, position: chapters.position };
const commentRows = () => db().select(commentRow).from(comments).innerJoin(users, eq(users.id, comments.userId)).innerJoin(chapters, eq(chapters.id, comments.chapterId)).$dynamic();

/** Bình luận gốc, mới nhất trước. */
export const commentsOf = (where: { chapterId: number } | { storyId: number }, limit = 100) =>
  commentRows().where(and(isNull(comments.parentId), eq(comments.hidden, false), eq(chapters.status, "published"),
    "chapterId" in where ? eq(comments.chapterId, where.chapterId) : eq(chapters.storyId, where.storyId)))
    .orderBy(desc(comments.createdAt), desc(comments.id)).limit(limit);
export type CommentRow = Awaited<ReturnType<typeof commentsOf>>[number];

/** Câu trả lời của các bình luận gốc, cũ trước, để đọc xuôi như một cuộc nói chuyện. */
export async function repliesOf(rootIds: number[]) {
  const by = new Map<number, CommentRow[]>();
  if (!rootIds.length) return by;
  for (const r of await commentRows().where(and(inArray(comments.parentId, rootIds), eq(comments.hidden, false))).orderBy(asc(comments.createdAt), asc(comments.id)))
    by.set(r.parentId!, [...(by.get(r.parentId!) ?? []), r]);
  return by;
}
