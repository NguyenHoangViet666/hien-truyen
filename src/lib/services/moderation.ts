import { and, desc, eq, gt, inArray, sql, type SQL } from "drizzle-orm";
import { db, transaction, type Tx } from "../db";
import { chapters, comments, flags, modLog, posts, stories, topics, users } from "../db/schema";
import { demoOn, isDemoEmail } from "../demo";
import { BOARDS, postUrl, REASONS, topicUrl, type Board, type LogAction, type Reason } from "../domain/forum";
import { isStaff } from "../domain/roles";
import { excerpt } from "../domain/text";
import { dateTimeLabel } from "../domain/time";
import { UserError } from "../errors";
import type { SessionUser } from "./auth";
import { isPublic } from "./catalog";
import { lockTopic, recountTopic } from "./forum";
import { dropNotice, notice, nthPost } from "./notify";

export type Kind = "comment" | "topic" | "post";
export const KIND_NAME: Record<Kind, string> = { comment: "Bình luận", topic: "Chủ đề", post: "Trả lời" };
type Staff = Pick<SessionUser, "id">;
export type Item = { kind: Kind; id: number; title?: string; body: string; userId: number; name: string; muted: boolean; staff: boolean; createdAt: Date; where: string; url: string };

export const log = (tx: Pick<Tx, "insert">, staff: Staff, action: LogAction, label: string, note = "") =>
  tx.insert(modLog).values({ actorId: staff.id, action, label: label.slice(0, 200), note: note.slice(0, 200), createdAt: new Date() });

/* Ba loại nội dung nằm ở ba bảng. Mỗi loại một hàm đọc, ra cùng một kiểu để hàng chờ không phải phân biệt. */
const who = { userId: users.id, name: users.name, role: users.role, mutedUntil: users.mutedUntil };
type Raw = { id: number; body: string; userId: number; name: string; role: SessionUser["role"]; mutedUntil: Date | null; createdAt: Date };
const base = (kind: Kind, r: Raw) => ({ kind, id: r.id, body: r.body, userId: r.userId, name: r.name, createdAt: r.createdAt, staff: isStaff(r.role), muted: !!r.mutedUntil && r.mutedUntil > new Date() });

const read: Record<Kind, (where: SQL, limit: number, open?: boolean) => Promise<Item[]>> = {
  comment: async (where, limit, open) => (await db().select({ ...who, id: comments.id, body: comments.body, createdAt: comments.createdAt, slug: stories.slug, story: stories.title, position: chapters.position })
    .from(comments).innerJoin(users, eq(users.id, comments.userId)).innerJoin(chapters, eq(chapters.id, comments.chapterId)).innerJoin(stories, eq(stories.id, chapters.storyId))
    .where(and(where, open ? and(eq(comments.hidden, false), isPublic, eq(chapters.status, "published")) : undefined)).orderBy(desc(comments.id)).limit(limit))
    .map((r) => ({ ...base("comment", r), where: `${r.story}, chương ${r.position}`, url: `/truyen/${r.slug}/${r.position}#bl-${r.id}` })),
  topic: async (where, limit, open) => (await db().select({ ...who, id: topics.id, title: topics.title, body: topics.body, createdAt: topics.createdAt, board: topics.board })
    .from(topics).innerJoin(users, eq(users.id, topics.userId)).where(and(where, open ? eq(topics.hidden, false) : undefined)).orderBy(desc(topics.id)).limit(limit))
    .map((r) => ({ ...base("topic", r), title: r.title, where: `Diễn đàn, mục ${BOARDS[r.board].name}`, url: topicUrl(r) })),
  post: async (where, limit, open) => (await db().select({ ...who, id: posts.id, body: posts.body, createdAt: posts.createdAt, topicId: topics.id, topic: topics.title, nth: nthPost() })
    .from(posts).innerJoin(users, eq(users.id, posts.userId)).innerJoin(topics, eq(topics.id, posts.topicId)).where(and(where, open ? and(eq(posts.hidden, false), eq(topics.hidden, false)) : undefined)).orderBy(desc(posts.id)).limit(limit))
    .map((r) => ({ ...base("post", r), where: `Diễn đàn, ${r.topic}`, url: postUrl({ id: r.topicId, title: r.topic }, r) })),
};
const idOf = { comment: comments.id, topic: topics.id, post: posts.id }, hiddenOf = { comment: comments.hidden, topic: topics.hidden, post: posts.hidden };
const flagOf = { comment: flags.commentId, topic: flags.topicId, post: flags.postId }, KINDS = Object.keys(idOf) as Kind[];

/** Báo cáo đang chờ, gộp theo nội dung. Nhiều người báo thì lên trước, bằng nhau thì ai chờ lâu lên trước. */
export async function queue() {
  const open = await db().select({ comment: flags.commentId, topic: flags.topicId, post: flags.postId, reason: flags.reason, n: sql<number>`count(*)`.mapWith(Number), first: sql<Date>`min(${flags.createdAt})`.mapWith(flags.createdAt) })
    .from(flags).where(eq(flags.resolved, false)).groupBy(flags.commentId, flags.topicId, flags.postId, flags.reason).limit(500);
  const by = new Map<string, { count: number; first: Date; reasons: Reason[] }>(), ids: Record<Kind, number[]> = { comment: [], topic: [], post: [] };
  for (const f of open) {
    const kind = KINDS.find((k) => f[k] !== null)!, key = `${kind}:${f[kind]}`, had = by.get(key);
    if (had) { had.count += f.n; had.reasons.push(f.reason); if (f.first < had.first) had.first = f.first; } else { by.set(key, { count: f.n, first: f.first, reasons: [f.reason] }); ids[kind].push(f[kind]!); }
  }
  const found = await Promise.all(KINDS.map((k) => (ids[k].length ? read[k](inArray(idOf[k], ids[k]), 500, true) : [])));
  return found.flat().map((i) => ({ ...i, ...by.get(`${i.kind}:${i.id}`)! })).sort((a, b) => b.count - a.count || a.first.getTime() - b.first.getTime());
}

export const hiddenItems = async (limit = 50) =>
  (await Promise.all(KINDS.map((k) => read[k](eq(hiddenOf[k], true), limit)))).flat().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);

export const logOf = (limit: number) =>
  db().select({ id: modLog.id, action: modLog.action, label: modLog.label, note: modLog.note, createdAt: modLog.createdAt, name: users.name }).from(modLog).leftJoin(users, eq(users.id, modLog.actorId)).orderBy(desc(modLog.id)).limit(limit);
export const handledSince = (since: Date) => db().$count(modLog, and(gt(modLog.createdAt, since), inArray(modLog.action, ["an", "bo-qua"])));

export async function report(userId: number, kind: Kind, id: number, reason: Reason) {
  const [i] = await read[kind](eq(idOf[kind], id), 1, true);
  if (!i) throw new UserError("Nội dung này không còn nữa");
  if (i.userId === userId) throw new UserError("Không báo cáo được bài của mình");
  await db().insert(flags).values({ userId, [`${kind}Id`]: id, reason }).onDuplicateKeyUpdate({ set: { reason } });
}

const need = async (kind: Kind, id: number) => {
  const [i] = await read[kind](eq(idOf[kind], id), 1);
  if (!i) throw new UserError("Nội dung này không còn nữa");
  return { ...i, label: `${KIND_NAME[kind]} của ${i.name}: “${excerpt(i.title ?? i.body, 90)}”` };
};
const flip = {
  comment: (tx: Tx, id: number, hidden: boolean) => tx.update(comments).set({ hidden }).where(and(eq(comments.id, id), eq(comments.hidden, !hidden))),
  topic: (tx: Tx, id: number, hidden: boolean) => tx.update(topics).set({ hidden }).where(and(eq(topics.id, id), eq(topics.hidden, !hidden))),
  post: (tx: Tx, id: number, hidden: boolean) => tx.update(posts).set({ hidden }).where(and(eq(posts.id, id), eq(posts.hidden, !hidden))),
};
const close = (tx: Tx, kind: Kind, id: number) => tx.update(flags).set({ resolved: true }).where(eq(flagOf[kind], id));

/** Ẩn hoặc hiện lại. Ẩn thì đóng luôn báo cáo, ghi nhật ký và nhắn lý do cho người viết. */
export async function setContentHidden(staff: Staff, kind: Kind, id: number, hidden: boolean, reason: Reason = "khac") {
  const i = await need(kind, id), ref = `an:${kind}:${id}`;
  await transaction(async (tx) => {
    const [p] = kind === "post" ? await tx.select({ topicId: posts.topicId }).from(posts).where(eq(posts.id, id)) : [];
    const t = p && (await lockTopic(tx, p.topicId));
    const [r] = await flip[kind](tx, id, hidden);
    if (!r.affectedRows) throw new UserError("Người khác vừa xử lý bài này rồi");
    if (t) await recountTopic(tx, t);
    await log(tx, staff, hidden ? "an" : "hien", i.label, hidden ? REASONS[reason] : "");
    if (!hidden) return void (await dropNotice(tx, i.userId, ref));
    await close(tx, kind, id);
    if (i.userId !== staff.id) await notice(tx, i.userId, ref, `${KIND_NAME[kind]} “${excerpt(i.title ?? i.body, 90)}” của bạn đã bị ẩn. Lý do: ${REASONS[reason]}.`);
  });
}

export async function dismiss(staff: Staff, kind: Kind, id: number) {
  const i = await need(kind, id);
  await transaction(async (tx) => { await close(tx, kind, id); await log(tx, staff, "bo-qua", i.label); });
}

/** days = 0 là trả lại quyền viết. Người kiểm duyệt và quản trị không bị ngưng ở đây. */
export async function mute(staff: Staff, userId: number, days: number) {
  const [u] = await db().select({ name: users.name, role: users.role, email: users.email }).from(users).where(eq(users.id, userId));
  if (!u) throw new UserError("Không tìm thấy người này");
  if (isStaff(u.role)) throw new UserError("Không ngưng quyền viết của người trong ban quản trị được");
  if (demoOn() && isDemoEmail(u.email)) throw new UserError("Tài khoản mẫu được giữ nguyên để người sau còn vào thử");
  const until = days ? new Date(Date.now() + days * 86_400_000) : null, ref = `cam-viet:${userId}`;
  await transaction(async (tx) => {
    await tx.update(users).set({ mutedUntil: until }).where(eq(users.id, userId));
    await log(tx, staff, until ? "cam-viet" : "cho-viet", u.name, until ? `${days} ngày` : "");
    if (until) await notice(tx, userId, ref, `Bạn bị tạm ngưng quyền bình luận và viết ở diễn đàn tới ${dateTimeLabel(until)}. Đọc truyện vẫn bình thường.`); else await dropNotice(tx, userId, ref);
  });
}

export type TopicStep = { pinned: boolean } | { closed: boolean } | { board: Board };
export const setTopic = (staff: Staff, id: number, v: TopicStep) =>
  transaction(async (tx) => {
    const t = await lockTopic(tx, id);
    await tx.update(topics).set(v).where(eq(topics.id, id));
    const [action, note] = "pinned" in v ? ([v.pinned ? "ghim" : "bo-ghim", ""] as const) : "closed" in v ? ([v.closed ? "dong" : "mo", ""] as const) : (["chuyen-muc", `Từ ${BOARDS[t.board].name} sang ${BOARDS[v.board].name}`] as const);
    await log(tx, staff, action, t.title, note);
  });

export const mutedUsers = () =>
  db().select({ id: users.id, name: users.name, until: users.mutedUntil }).from(users).where(gt(users.mutedUntil, new Date())).orderBy(desc(users.mutedUntil)).limit(100);
