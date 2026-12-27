import { and, asc, desc, eq, gt, like, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db, transaction, type Tx } from "../db";
import { posts, stories, topics, users } from "../db/schema";
import { POSTS_PER_PAGE, type Board } from "../domain/forum";
import { isStaff } from "../domain/roles";
import { plain } from "../domain/text";
import { dateTimeLabel } from "../domain/time";
import { UserError } from "../errors";
import type { SessionUser } from "./auth";
import { isPublic } from "./catalog";
import { notifyPost } from "./notify";

type Writer = Pick<SessionUser, "id" | "role">;
export const TOPICS_PER_PAGE = 20;
const count = sql<number>`count(*)`.mapWith(Number);

/** Mọi chỗ cho người dùng viết công khai đều hỏi hàm này trước. */
export async function mayWrite(userId: number) {
  const [u] = await db().select({ until: users.mutedUntil }).from(users).where(eq(users.id, userId));
  if (u?.until && u.until > new Date()) throw new UserError(`Bạn đang bị tạm ngưng quyền viết tới ${dateTimeLabel(u.until)}. Đọc truyện vẫn bình thường`);
}

const row = {
  id: topics.id, board: topics.board, title: topics.title, userId: topics.userId, name: users.name, role: users.role, pinned: topics.pinned, closed: topics.closed,
  replyCount: topics.replyCount, lastPostAt: topics.lastPostAt, createdAt: topics.createdAt, slug: stories.slug, story: stories.title, scene: stories.scene, storyAuthorId: stories.authorId,
};
/** Truyện đang bị ẩn thì chủ đề vẫn còn, chỉ không gắn bìa nữa. */
const rows = () =>
  db().select(row).from(topics).innerJoin(users, eq(users.id, topics.userId)).leftJoin(stories, and(eq(stories.id, topics.storyId), isPublic)).$dynamic();

export async function topicList(f: { board?: Board; q?: string; page?: number }) {
  const q = plain(f.q ?? "").trim();
  const where = and(eq(topics.hidden, false), f.board && eq(topics.board, f.board), q ? like(topics.searchText, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined);
  const [items, total] = await Promise.all([
    rows().where(where).orderBy(desc(topics.pinned), desc(topics.lastPostAt), desc(topics.id)).limit(TOPICS_PER_PAGE).offset((Math.max(1, f.page ?? 1) - 1) * TOPICS_PER_PAGE),
    db().$count(topics, where),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / TOPICS_PER_PAGE)) };
}
export type TopicRow = Awaited<ReturnType<typeof topicList>>["items"][number];

export const boardCounts = async () =>
  new Map((await db().select({ board: topics.board, n: count }).from(topics).where(eq(topics.hidden, false)).groupBy(topics.board)).map((r) => [r.board, r.n]));

export const topicsOfStory = (storyId: number, limit: number) =>
  rows().where(and(eq(topics.storyId, storyId), eq(topics.hidden, false))).orderBy(desc(topics.lastPostAt)).limit(limit);

/** Cho trang chủ: chủ đề đã có người trả lời và còn mở, nên bài rao vặt không ai đáp không lọt lên đây. */
export const liveTopics = (limit: number) =>
  rows().where(and(eq(topics.hidden, false), eq(topics.closed, false), gt(topics.replyCount, 0))).orderBy(desc(topics.lastPostAt), desc(topics.id)).limit(limit);

export async function topicById(id: number) {
  const [t] = await db().select({ ...row, body: topics.body, editedAt: topics.editedAt }).from(topics).innerJoin(users, eq(users.id, topics.userId)).leftJoin(stories, and(eq(stories.id, topics.storyId), isPublic)).where(and(eq(topics.id, id), eq(topics.hidden, false)));
  return t ?? null;
}

export async function postsOf(topicId: number, page: number) {
  const q = alias(posts, "trich"), who = alias(users, "nguoi_duoc_trich"), p = alias(posts, "truoc_no");
  // Câu được trích có thể nằm ở trang trước, nên phải biết nó đứng thứ mấy.
  const quoteNth = sql<number>`(select count(*) from ${posts} ${sql.identifier("truoc_no")} where ${p.topicId} = ${posts.topicId} and ${p.hidden} = false and ${p.id} <= ${q.id})`.mapWith(Number);
  return db().select({ id: posts.id, body: posts.body, userId: posts.userId, name: users.name, role: users.role, createdAt: posts.createdAt, editedAt: posts.editedAt, quoteId: q.id, quote: q.body, quoteName: who.name, quoteNth })
    .from(posts).innerJoin(users, eq(users.id, posts.userId)).leftJoin(q, and(eq(q.id, posts.quoteId), eq(q.hidden, false))).leftJoin(who, eq(who.id, q.userId))
    .where(and(eq(posts.topicId, topicId), eq(posts.hidden, false))).orderBy(asc(posts.id)).limit(POSTS_PER_PAGE).offset((page - 1) * POSTS_PER_PAGE);
}
export type PostRow = Awaited<ReturnType<typeof postsOf>>[number];

export async function lockTopic(tx: Tx, id: number) {
  const [t] = await tx.select().from(topics).where(eq(topics.id, id)).for("update");
  if (!t) throw new UserError("Chủ đề này không còn nữa");
  return t;
}
/** Đếm lại từ chính bảng trả lời, gọi khi đang khóa dòng chủ đề. */
export async function recountTopic(tx: Tx, t: { id: number; createdAt: Date }) {
  const [r] = await tx.select({ n: count, last: sql<Date | null>`max(${posts.createdAt})`.mapWith(posts.createdAt) }).from(posts).where(and(eq(posts.topicId, t.id), eq(posts.hidden, false)));
  await tx.update(topics).set({ replyCount: r!.n, lastPostAt: r!.last ?? t.createdAt }).where(eq(topics.id, t.id));
}

export type TopicInput = { board: Board; title: string; body: string; storySlug?: string };
export async function createTopic(user: Writer, v: TopicInput): Promise<number> {
  await mayWrite(user.id);
  if (v.board === "thong-bao" && !isStaff(user.role)) throw new UserError("Mục Thông báo chỉ dành cho ban quản trị");
  const recent = await db().$count(topics, and(eq(topics.userId, user.id), gt(topics.createdAt, new Date(Date.now() - 600_000))));
  if (recent >= 3) throw new UserError("Bạn vừa mở ba chủ đề liền. Chờ ít phút rồi mở tiếp");
  const [s] = v.storySlug ? await db().select({ id: stories.id }).from(stories).where(and(eq(stories.slug, v.storySlug), isPublic)) : [];
  const at = new Date();
  const [r] = await db().insert(topics).values({ board: v.board, userId: user.id, storyId: s?.id ?? null, title: v.title, body: v.body, searchText: plain(v.title), lastPostAt: at, createdAt: at });
  return r.insertId;
}

export async function reply(user: Writer, topicId: number, body: string, quoteId?: number): Promise<number> {
  await mayWrite(user.id);
  const recent = await db().$count(posts, and(eq(posts.userId, user.id), gt(posts.createdAt, new Date(Date.now() - 60_000))));
  if (recent >= 5) throw new UserError("Trả lời hơi nhanh, chờ một phút rồi gửi tiếp");
  return transaction(async (tx) => {
    const t = await lockTopic(tx, topicId);
    if (t.hidden) throw new UserError("Chủ đề này không còn nữa");
    if (t.closed) throw new UserError("Chủ đề này đã đóng, không trả lời thêm được");
    const [q] = quoteId === undefined ? [] : await tx.select({ id: posts.id, userId: posts.userId }).from(posts).where(and(eq(posts.id, quoteId), eq(posts.topicId, topicId), eq(posts.hidden, false)));
    if (quoteId !== undefined && !q) throw new UserError("Câu bạn trả lời không còn nữa");
    const [r] = await tx.insert(posts).values({ topicId, userId: user.id, quoteId: q?.id ?? null, body, createdAt: new Date() });
    await recountTopic(tx, t);
    await notifyPost(tx, { id: r.insertId, from: user.id, ownerId: t.userId, repliedTo: q?.userId });
    return r.insertId;
  });
}

const mustHit = (r: { affectedRows: number }) => { if (!r.affectedRows) throw new UserError("Không tìm thấy bài này trong các bài của bạn"); };
export async function editTopic(user: Writer, id: number, v: { title: string; body: string }) {
  await mayWrite(user.id);
  mustHit((await db().update(topics).set({ ...v, searchText: plain(v.title), editedAt: new Date() }).where(and(eq(topics.id, id), eq(topics.userId, user.id), eq(topics.hidden, false), eq(topics.closed, false))))[0]);
}
export async function editPost(user: Writer, id: number, body: string) {
  await mayWrite(user.id);
  mustHit((await db().update(posts).set({ body, editedAt: new Date() }).where(and(eq(posts.id, id), eq(posts.userId, user.id), eq(posts.hidden, false))))[0]);
}
export const deletePost = (user: Writer, id: number) =>
  transaction(async (tx) => {
    const [p] = await tx.select({ topicId: posts.topicId }).from(posts).where(and(eq(posts.id, id), eq(posts.userId, user.id), eq(posts.hidden, false)));
    if (!p) return mustHit({ affectedRows: 0 });
    const t = await lockTopic(tx, p.topicId);
    await tx.delete(posts).where(eq(posts.id, id));
    await recountTopic(tx, t);
  });
/** Có người trả lời rồi thì chủ đề là của chung, không tự xóa được nữa. Đếm cả trả lời đang bị ẩn. */
export const deleteTopic = (user: Writer, id: number) =>
  transaction(async (tx) => {
    const t = await lockTopic(tx, id);
    if (t.userId !== user.id || t.hidden) return mustHit({ affectedRows: 0 });
    if (await tx.$count(posts, eq(posts.topicId, id))) throw new UserError("Đã có người trả lời nên không xóa được. Bạn vẫn sửa được nội dung");
    await tx.delete(topics).where(eq(topics.id, id));
  });

