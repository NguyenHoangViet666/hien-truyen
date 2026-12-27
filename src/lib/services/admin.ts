import { and, desc, eq, gte, isNotNull, isNull, like, lte, or, sql, type SQL } from "drizzle-orm";
import { db, transaction } from "../db";
import { chapterDays, chapters, comments, posts, sessions, stories, topics, users, type Role } from "../db/schema";
import { demoOn, isDemoEmail } from "../demo";
import { ROLES } from "../domain/roles";
import { plain } from "../domain/text";
import { dayStart, lastDays } from "../domain/time";
import { UserError } from "../errors";
import type { SessionUser } from "./auth";
import { isPublic } from "./catalog";
import { log } from "./moderation";
import { dropNotice, notice } from "./notify";
import type { Range } from "./stats";

type Staff = Pick<SessionUser, "id">;
export const ADMIN_PAGE = 30;
const n = sql<number>`count(*)`.mapWith(Number);
const pattern = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const paged = <T>(items: T[], total: number) => ({ items, total, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE)) });
const from = (page: number) => (Math.max(1, page) - 1) * ADMIN_PAGE;

export type StoryState = "hien" | "an" | "nhap";
export async function allStories(f: { q?: string; state?: StoryState; page?: number } = {}) {
  const q = plain(f.q ?? "").trim();
  const where = and(q ? like(stories.searchText, pattern(q)) : undefined, f.state === "an" ? eq(stories.hidden, true) : f.state === "nhap" ? isNull(stories.lastPublishedAt) : f.state === "hien" ? isPublic : undefined);
  const [items, total] = await Promise.all([
    db().select({ id: stories.id, slug: stories.slug, title: stories.title, scene: stories.scene, author: users.name, chapterCount: stories.chapterCount, views: stories.views, hidden: stories.hidden, featured: stories.featured })
      .from(stories).innerJoin(users, eq(users.id, stories.authorId)).where(where).orderBy(desc(stories.id)).limit(ADMIN_PAGE).offset(from(f.page ?? 1)),
    db().$count(stories, where),
  ]);
  return paged(items, total);
}

/** Bản trưng bày không cho tìm theo email, kẻo dò ra được email người đăng ký. */
export async function allUsers(f: { q?: string; role?: Role; page?: number } = {}) {
  const q = (f.q ?? "").trim(), byName = like(users.name, pattern(q));
  const where = and(q ? (demoOn() ? byName : or(byName, like(users.email, pattern(q)))) : undefined, f.role && eq(users.role, f.role));
  const [items, total] = await Promise.all([
    db().select({ id: users.id, name: users.name, email: users.email, role: users.role, locked: users.locked, mutedUntil: users.mutedUntil, createdAt: users.createdAt }).from(users).where(where).orderBy(desc(users.createdAt), desc(users.id)).limit(ADMIN_PAGE).offset(from(f.page ?? 1)),
    db().$count(users, where),
  ]);
  return paged(items, total);
}

/** Số liệu cả web trong số ngày gần nhất, kèm kỳ liền trước để so. */
export async function siteStats(range: Range, now = new Date()) {
  const both = lastDays(range * 2, now), days = both.slice(range), first = days[0]!, since = dayStart(first), before = dayStart(both[0]!);
  const talk = async (a: Date, b?: Date) => (await Promise.all([comments, topics, posts].map((t) => db().$count(t, and(eq(t.hidden, false), gte(t.createdAt, a), b && sql`${t.createdAt} < ${b}`))))).reduce((x, y) => x + y, 0);
  const signupDay = sql<string>`date_format(date_add(${users.createdAt}, interval 7 hour), '%Y-%m-%d')`.as("ngay");
  const [reads, joined, members, live, said, saidBefore, top] = await Promise.all([
    db().select({ day: chapterDays.day, views: sql<number>`sum(${chapterDays.views})`.mapWith(Number) }).from(chapterDays).where(and(gte(chapterDays.day, both[0]!), lte(chapterDays.day, days.at(-1)!))).groupBy(chapterDays.day),
    db().select({ day: signupDay, n }).from(users).where(gte(users.createdAt, before)).groupBy(signupDay),
    db().$count(users), db().$count(stories, isPublic), talk(since), talk(before, since),
    db().select({ id: stories.id, slug: stories.slug, title: stories.title, scene: stories.scene, author: users.name, views: sql<number>`sum(${chapterDays.views})`.mapWith(Number), finishes: sql<number>`sum(${chapterDays.finishes})`.mapWith(Number) })
      .from(chapterDays).innerJoin(chapters, eq(chapters.id, chapterDays.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId)).innerJoin(users, eq(users.id, stories.authorId))
      .where(and(gte(chapterDays.day, first), isPublic)).groupBy(stories.id, stories.slug, stories.title, stories.scene, users.name).orderBy(desc(sql`sum(${chapterDays.views})`)).limit(5),
  ]);
  const series = (rows: { day: string; n: number }[]) => { const by = new Map(rows.map((r) => [r.day, r.n])), at = (d: string) => by.get(d) ?? 0; return { days: days.map((d) => ({ day: d, n: at(d) })), now: days.reduce((s, d) => s + at(d), 0), before: both.slice(0, range).reduce((s, d) => s + at(d), 0) }; };
  return { reads: series(reads.map((r) => ({ day: r.day, n: r.views }))), joined: series(joined), members, live, talk: { now: said, before: saidBefore }, top };
}

export const setHidden = (staff: Staff, storyId: number, hidden: boolean) =>
  transaction(async (tx) => {
    const [s] = await tx.select().from(stories).where(eq(stories.id, storyId)).for("update");
    if (!s) throw new UserError("Truyện này không còn nữa");
    if (s.hidden === hidden) return;
    await tx.update(stories).set(hidden ? { hidden, featured: false } : { hidden }).where(eq(stories.id, storyId));
    await log(tx, staff, hidden ? "an-truyen" : "hien-truyen", s.title);
    const ref = `an:story:${storyId}`;
    if (!hidden) await dropNotice(tx, s.authorId, ref);
    else if (s.authorId !== staff.id) await notice(tx, s.authorId, ref, `Truyện “${s.title}” của bạn đang bị quản trị ẩn khỏi trang công khai. Bản thảo vẫn còn nguyên trong bàn viết.`);
  });

export const feature = (staff: Staff, storyId: number) =>
  transaction(async (tx) => {
    const [s] = await tx.select().from(stories).where(and(eq(stories.id, storyId), eq(stories.hidden, false), isNotNull(stories.lastPublishedAt)) as SQL);
    if (!s) throw new UserError("Chỉ đưa lên đầu trang được truyện đang hiện công khai");
    await tx.update(stories).set({ featured: false }).where(eq(stories.featured, true));
    await tx.update(stories).set({ featured: true }).where(eq(stories.id, storyId));
    await log(tx, staff, "dau-trang", s.title);
  });

/** Quản trị không tự đổi quyền hay tự khóa mình, nên hệ thống luôn còn ít nhất một quản trị. */
export async function updateUser(staff: Staff, userId: number, change: { role?: Role; locked?: boolean }) {
  if (staff.id === userId) throw new UserError("Không tự đổi quyền hoặc khóa chính mình được");
  await transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!u) throw new UserError("Không tìm thấy người này");
    if (demoOn() && isDemoEmail(u.email)) throw new UserError("Tài khoản mẫu được giữ nguyên để người sau còn vào thử");
    await tx.update(users).set(change).where(eq(users.id, userId));
    if (change.locked) await tx.delete(sessions).where(eq(sessions.userId, userId));
    if (change.role && change.role !== u.role) await log(tx, staff, "doi-vai", u.name, `Từ ${ROLES[u.role]} sang ${ROLES[change.role]}`);
    if (change.locked !== undefined && change.locked !== u.locked) await log(tx, staff, change.locked ? "khoa-tk" : "mo-tk", u.name);
  });
}
