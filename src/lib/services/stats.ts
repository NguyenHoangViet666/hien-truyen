import { and, asc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db } from "../db";
import { chapterDays, chapters, comments, shelf, stories } from "../db/schema";
import { lastDays } from "../domain/time";

const total = (c: typeof chapterDays.views | typeof chapterDays.finishes) => sql<number>`coalesce(sum(${c}), 0)`.mapWith(Number);
export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

/** Số liệu của một tác giả trong số ngày gần nhất, cho mọi truyện hoặc một truyện. */
export async function authorStats(authorId: number, range: Range, storyId?: number, now = new Date()) {
  const both = lastDays(range * 2, now), days = both.slice(range), from = days[0]!, to = days.at(-1)!;
  const mine = and(eq(stories.authorId, authorId), storyId ? eq(stories.id, storyId) : undefined) as SQL;
  const inRange = and(eq(chapterDays.chapterId, chapters.id), gte(chapterDays.day, from), lte(chapterDays.day, to));
  // Bình luận lưu giờ UTC, nên mốc đầu là 0 giờ Việt Nam của ngày đầu tiên.
  const since = new Date(`${from}T00:00:00+07:00`);

  const [daily, rows, [talk], followers] = await Promise.all([
    db().select({ day: chapterDays.day, views: total(chapterDays.views), finishes: total(chapterDays.finishes) }).from(chapterDays)
      .innerJoin(chapters, eq(chapters.id, chapterDays.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId))
      .where(and(mine, gte(chapterDays.day, both[0]!), lte(chapterDays.day, to))).groupBy(chapterDays.day),
    db().select({ id: chapters.id, storyId: stories.id, story: stories.title, position: chapters.position, title: chapters.title, views: total(chapterDays.views), finishes: total(chapterDays.finishes) })
      .from(chapters).innerJoin(stories, eq(stories.id, chapters.storyId)).leftJoin(chapterDays, inRange)
      .where(and(mine, eq(chapters.status, "published"))).groupBy(chapters.id, stories.id, stories.title, chapters.position, chapters.title).orderBy(asc(stories.id), asc(chapters.position)),
    db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(comments).innerJoin(chapters, eq(chapters.id, comments.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId))
      .where(and(mine, eq(comments.hidden, false), gte(comments.createdAt, since), sql`${comments.userId} <> ${authorId}`)),
    db().select({ storyId: shelf.storyId, n: sql<number>`count(*)`.mapWith(Number) }).from(shelf).innerJoin(stories, eq(stories.id, shelf.storyId)).where(mine).groupBy(shelf.storyId),
  ]);

  const by = new Map(daily.map((d) => [d.day, d]));
  const sum = (list: string[], k: "views" | "finishes") => list.reduce((n, d) => n + (by.get(d)?.[k] ?? 0), 0);
  return {
    days: days.map((d) => ({ day: d, views: by.get(d)?.views ?? 0 })),
    views: sum(days, "views"), finishes: sum(days, "finishes"), before: sum(both.slice(0, range), "views"),
    comments: talk!.n, followers: followers.reduce((n, f) => n + f.n, 0), chapters: rows,
  };
}
