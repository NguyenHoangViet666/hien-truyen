import { and, desc, eq, sql } from "drizzle-orm";
import { db, transaction } from "../db";
import { chapters, comments, reports, sessions, stories, users, type Role } from "../db/schema";
import { demoOn, isDemoEmail } from "../demo";
import { UserError } from "../errors";

export const allStories = () =>
  db().select({ id: stories.id, slug: stories.slug, title: stories.title, author: users.name, chapterCount: stories.chapterCount, views: stories.views, hidden: stories.hidden, featured: stories.featured })
    .from(stories).innerJoin(users, eq(users.id, stories.authorId)).orderBy(desc(stories.id)).limit(200);

export const allUsers = () =>
  db().select({ id: users.id, name: users.name, email: users.email, role: users.role, locked: users.locked, createdAt: users.createdAt }).from(users).orderBy(desc(users.id)).limit(200);

export const openReports = () =>
  db().select({ id: comments.id, body: comments.body, name: users.name, slug: stories.slug, story: stories.title, position: chapters.position, count: sql<number>`count(*)`.mapWith(Number) })
    .from(reports).innerJoin(comments, eq(comments.id, reports.commentId)).innerJoin(users, eq(users.id, comments.userId))
    .innerJoin(chapters, eq(chapters.id, comments.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId))
    .where(and(eq(reports.resolved, false), eq(comments.hidden, false)))
    .groupBy(comments.id, comments.body, users.name, stories.slug, stories.title, chapters.position).orderBy(desc(sql`count(*)`)).limit(100);

export const setHidden = (storyId: number, hidden: boolean) =>
  db().update(stories).set(hidden ? { hidden, featured: false } : { hidden }).where(eq(stories.id, storyId));

export const feature = (storyId: number) =>
  transaction(async (tx) => {
    const [s] = await tx.select().from(stories).where(eq(stories.id, storyId));
    if (!s || s.hidden || !s.lastPublishedAt) throw new UserError("Chỉ đưa lên đầu trang được truyện đang hiện công khai");
    await tx.update(stories).set({ featured: false }).where(eq(stories.featured, true));
    await tx.update(stories).set({ featured: true }).where(eq(stories.id, storyId));
  });

export const resolveReports = (commentId: number, hide: boolean) =>
  transaction(async (tx) => {
    if (hide) await tx.update(comments).set({ hidden: true }).where(eq(comments.id, commentId));
    await tx.update(reports).set({ resolved: true }).where(eq(reports.commentId, commentId));
  });

/** Quản trị không tự đổi quyền hay tự khóa mình, nên hệ thống luôn còn ít nhất một quản trị. */
export async function updateUser(adminId: number, userId: number, change: { role?: Role; locked?: boolean }) {
  if (adminId === userId) throw new UserError("Không tự đổi quyền hoặc khóa chính mình được");
  const [u] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (u && demoOn() && isDemoEmail(u.email)) throw new UserError("Tài khoản mẫu được giữ nguyên để người sau còn vào thử");
  await transaction(async (tx) => {
    await tx.update(users).set(change).where(eq(users.id, userId));
    if (change.locked) await tx.delete(sessions).where(eq(sessions.userId, userId));
  });
}
