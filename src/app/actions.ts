"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO, demoOn } from "@/lib/demo";
import type { Role } from "@/lib/db/schema";
import { GENRE_KEYS, SCENE_KEYS } from "@/lib/domain/catalog";
import { BOARD_KEYS, postUrl, REASON_KEYS, topicUrl, type Board, type Reason } from "@/lib/domain/forum";
import { safeNext } from "@/lib/domain/text";
import { UserError } from "@/lib/errors";
import { mustOwn, updateProfile } from "@/lib/services/account";
import * as admin from "@/lib/services/admin";
import * as auth from "@/lib/services/auth";
import * as forum from "@/lib/services/forum";
import * as library from "@/lib/services/library";
import * as mod from "@/lib/services/moderation";
import * as notify from "@/lib/services/notify";
import * as studio from "@/lib/services/studio";
import { currentUser, requireAdmin, requireAuthor, requireStaff, requireUser, sessionToken, signInAs, signOutNow } from "@/lib/session";

export type State = { error?: string; ok?: string; values?: Record<string, string> };

/** Lỗi nhập liệu thành thông báo, lỗi hệ thống và redirect thì ném tiếp. */
async function attempt(work: () => Promise<State | void>): Promise<State> {
  try { return (await work()) ?? {}; } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Dữ liệu chưa hợp lệ" };
    throw e;
  }
}
const id = z.coerce.number().int().positive();
const text = (max: number, need: string) => z.string().trim().min(1, need).max(max, `Dài quá, tối đa ${max} ký tự`);
const email = z.string().trim().max(190).pipe(z.email("Email chưa đúng"));

const newPassword = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự").max(200, "Mật khẩu dài quá");

/* ---------- tài khoản ---------- */
export async function signUp(_: State, fd: FormData): Promise<State> {
  const values = { name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? "") };
  const r = await attempt(async () => {
    const v = z.object({ name: text(60, "Nhập tên hiển thị"), email, password: newPassword }).parse(Object.fromEntries(fd));
    await signInAs(await auth.register(v));
  });
  if (r.error) return { ...r, values };
  redirect(safeNext(fd.get("tiep")));
}
export async function signIn(_: State, fd: FormData): Promise<State> {
  const r = await attempt(async () => {
    const v = z.object({ email, password: z.string().min(1, "Nhập mật khẩu").max(200, "Mật khẩu dài quá") }).parse(Object.fromEntries(fd));
    await signInAs(await auth.login(v.email, v.password));
  });
  if (r.error) return { ...r, values: { email: String(fd.get("email") ?? "") } };
  redirect(safeNext(fd.get("tiep")));
}
export async function demoSignIn(fd: FormData) {
  const role = z.enum(Object.keys(DEMO) as [keyof typeof DEMO]).parse(fd.get("vai"));
  if (!demoOn()) redirect("/dang-nhap");
  // Không qua mật khẩu, để ai đó cố tình nhập sai nhiều lần cũng không làm kẹt nút này.
  const userId = await auth.userIdByEmail(DEMO[role].email);
  if (!userId) redirect("/dang-nhap");
  await signInAs(userId);
  const next = safeNext(fd.get("tiep"));
  redirect(next !== "/" ? next : role === "tac-gia" ? "/viet" : role === "quan-tri" ? "/quan-tri" : role === "kiem-duyet" ? "/kiem-duyet" : "/");
}
export async function signOut() { await signOutNow(); redirect("/"); }
export async function startWriting() {
  await auth.becomeAuthor((await requireUser("/viet")).id);
  redirect("/viet");
}

export async function saveProfile(_: State, fd: FormData): Promise<State> {
  const u = await requireUser("/tai-khoan"), values = { name: String(fd.get("name") ?? ""), bio: String(fd.get("bio") ?? "") };
  const r = await attempt(async () => {
    mustOwn(u);
    await updateProfile(u.id, z.object({ name: text(60, "Nhập tên hiển thị"), bio: z.string().trim().max(300, "Giới thiệu dài quá, tối đa 300 ký tự") }).parse(values));
    refresh();
    return { ok: "Đã lưu hồ sơ" };
  });
  return r.error ? { ...r, values } : r;
}
export async function changePassword(_: State, fd: FormData): Promise<State> {
  const u = await requireUser("/tai-khoan");
  return attempt(async () => {
    mustOwn(u);
    const v = z.object({ current: z.string().min(1, "Nhập mật khẩu hiện tại").max(200, "Mật khẩu hiện tại không đúng"), next: newPassword }).parse(Object.fromEntries(fd));
    await auth.changePassword(u, (await sessionToken())!, v.current, v.next);
    refresh();
    return { ok: "Đã đổi mật khẩu" };
  });
}
export async function closeOthers(): Promise<State> {
  const u = await requireUser("/tai-khoan");
  return attempt(async () => { mustOwn(u); await auth.closeOtherSessions(u.id, (await sessionToken())!); return { ok: "Đã đăng xuất các máy khác" }; });
}
export async function markSeen(upTo: number) {
  const u = await currentUser();
  if (u) await notify.markSeen(u.id, id.parse(upTo));
}

/* ---------- độc giả ---------- */
export async function setShelf(storyId: number, on: boolean): Promise<State> {
  const u = await currentUser();
  if (!u) return { error: "Đăng nhập để cất truyện vào tủ" };
  return attempt(async () => { await library.setShelf(u.id, id.parse(storyId), z.boolean().parse(on)); refresh(); });
}
export async function sendComment(_: State, fd: FormData): Promise<State> {
  const u = await currentUser();
  if (!u) return { error: "Đăng nhập để bình luận" };
  const r = await attempt(async () => {
    await library.addComment(u.id, id.parse(fd.get("chapterId")), text(1000, "Viết gì đó rồi hẵng gửi").parse(fd.get("body")), fd.has("replyTo") ? id.parse(fd.get("replyTo")) : undefined);
    refresh();
    return { ok: "Đã gửi" };
  });
  return r.error ? { ...r, values: { body: String(fd.get("body") ?? "") } } : r;
}
export async function deleteComment(commentId: number): Promise<State> {
  const u = await requireUser();
  return attempt(async () => { await library.deleteOwnComment(u.id, id.parse(commentId)); refresh(); });
}

/* ---------- tác giả ---------- */
const storyInput = z.object({
  title: text(80, "Nhập tên truyện"), summary: text(600, "Nhập giới thiệu truyện"), schedule: z.string().trim().max(60, "Lịch đăng dài quá"),
  scene: z.enum(SCENE_KEYS as [(typeof SCENE_KEYS)[number]]), genres: z.array(z.enum(GENRE_KEYS as [(typeof GENRE_KEYS)[number]])).min(1, "Chọn ít nhất một thể loại").max(3, "Chọn tối đa ba thể loại"),
  finished: z.boolean(),
});
export async function saveStory(storyId: number | null, input: z.input<typeof storyInput>): Promise<State> {
  const u = await requireAuthor();
  let created = 0;
  const r = await attempt(async () => {
    const v = storyInput.parse(input);
    if (storyId === null) { created = await studio.createStory(u, v); return; }
    await studio.updateStory(u, id.parse(storyId), v); refresh();
    return { ok: "Đã lưu thông tin truyện" };
  });
  if (created) redirect(`/viet/${created}`);
  return r;
}
export async function removeStory(storyId: number): Promise<State> {
  const u = await requireAuthor();
  const r = await attempt(() => studio.deleteStory(u, id.parse(storyId)));
  if (r.error) return r;
  redirect("/viet");
}
export async function addChapter(storyId: number, _: State, fd: FormData): Promise<State> {
  const u = await requireAuthor();
  let created = 0;
  const r = await attempt(async () => { created = await studio.createChapter(u, id.parse(storyId), text(120, "Đặt tên cho chương mới").parse(fd.get("title"))); });
  if (r.error) return r;
  redirect(`/viet/${storyId}/${created}`);
}
export async function saveChapter(chapterId: number, input: { title: string; body: string; rev: number }): Promise<{ rev?: number; error?: string }> {
  const u = await currentUser();
  if (!u || u.role === "reader") return { error: "Phiên đăng nhập đã hết. Chép phần đang viết ra rồi đăng nhập lại" };
  let rev = 0;
  const r = await attempt(async () => {
    const v = z.object({ title: text(120, "Chương cần có tên"), body: z.string().max(200_000, "Chương dài quá, tách làm hai nhé"), rev: z.number().int() }).parse(input);
    rev = await studio.saveChapter(u, id.parse(chapterId), v);
  });
  return r.error ? { error: r.error } : { rev };
}
export async function chapterStep(chapterId: number, step: "dang" | "go" | "xoa" | "len" | "xuong"): Promise<State> {
  const u = await requireAuthor();
  return attempt(async () => {
    const c = id.parse(chapterId);
    if (step === "dang") await studio.publishChapter(u, c);
    else if (step === "go") await studio.unpublishChapter(u, c);
    else if (step === "xoa") await studio.deleteChapter(u, c);
    else await studio.moveChapter(u, c, step === "len" ? -1 : 1);
    refresh();
  });
}

/* ---------- diễn đàn ---------- */
const board = z.enum(BOARD_KEYS as [Board, ...Board[]], "Chọn một mục");
const topicTitle = text(120, "Đặt tên cho chủ đề"), topicBody = text(5000, "Viết vài dòng để mọi người biết bạn muốn nói gì"), postBody = text(3000, "Chưa có chữ nào");

export async function openTopic(_: State, fd: FormData): Promise<State> {
  const u = await requireUser("/dien-dan/moi"), values = { title: String(fd.get("title") ?? ""), body: String(fd.get("body") ?? ""), board: String(fd.get("board") ?? ""), storySlug: String(fd.get("storySlug") ?? "") };
  let to = "";
  const r = await attempt(async () => {
    const v = z.object({ board, title: topicTitle, body: topicBody, storySlug: z.string().max(100) }).parse(values);
    to = topicUrl({ id: await forum.createTopic(u, v), title: v.title });
  });
  if (r.error) return { ...r, values };
  redirect(to);
}
export async function sendReply(topicId: number, body: string, quoteId?: number): Promise<State & { to?: string }> {
  const u = await currentUser();
  if (!u) return { error: "Đăng nhập rồi mới trả lời được" };
  let to = "";
  const r = await attempt(async () => {
    const t = id.parse(topicId), made = await forum.reply(u, t, postBody.parse(body), quoteId === undefined ? undefined : id.parse(quoteId));
    const topic = await forum.topicById(t);
    if (topic) to = postUrl(topic, { id: made, nth: topic.replyCount });
    refresh();
  });
  return r.error ? r : { ok: "Đã gửi", to };
}
export async function saveTopic(topicId: number, v: { title: string; body: string }): Promise<State> {
  const u = await requireUser("/dien-dan");
  return attempt(async () => { await forum.editTopic(u, id.parse(topicId), z.object({ title: topicTitle, body: topicBody }).parse(v)); refresh(); });
}
export async function savePost(postId: number, body: string): Promise<State> {
  const u = await requireUser("/dien-dan");
  return attempt(async () => { await forum.editPost(u, id.parse(postId), postBody.parse(body)); refresh(); });
}
export async function removePost(postId: number): Promise<State> {
  const u = await requireUser("/dien-dan");
  return attempt(async () => { await forum.deletePost(u, id.parse(postId)); refresh(); });
}
export async function removeTopic(topicId: number): Promise<State> {
  const u = await requireUser("/dien-dan"), r = await attempt(() => forum.deleteTopic(u, id.parse(topicId)));
  if (r.error) return r;
  redirect("/dien-dan");
}

/* ---------- kiểm duyệt ---------- */
const kind = z.enum(["comment", "topic", "post"]), reason = z.enum(REASON_KEYS as [Reason, ...Reason[]]);
export async function report(k: mod.Kind, target: number, why: Reason): Promise<State> {
  const u = await currentUser();
  if (!u) return { error: "Đăng nhập rồi mới báo cáo được" };
  return attempt(async () => { await mod.report(u.id, kind.parse(k), id.parse(target), reason.parse(why)); return { ok: "Đã báo cáo" }; });
}
export async function hideContent(k: mod.Kind, target: number, why: Reason): Promise<State> {
  const u = await requireStaff();
  return attempt(async () => { await mod.setContentHidden(u, kind.parse(k), id.parse(target), true, reason.parse(why)); refresh(); });
}
export async function showContent(k: mod.Kind, target: number): Promise<State> {
  const u = await requireStaff();
  return attempt(async () => { await mod.setContentHidden(u, kind.parse(k), id.parse(target), false); refresh(); });
}
export async function dismissReports(k: mod.Kind, target: number): Promise<State> {
  const u = await requireStaff();
  return attempt(async () => { await mod.dismiss(u, kind.parse(k), id.parse(target)); refresh(); });
}
export async function muteUser(userId: number, days: number): Promise<State> {
  const u = await requireStaff();
  return attempt(async () => { await mod.mute(u, id.parse(userId), z.number().int().min(0).max(30).parse(days)); refresh(); });
}
export async function topicStep(topicId: number, step: { pinned: boolean } | { closed: boolean } | { board: Board }): Promise<State> {
  const u = await requireStaff();
  return attempt(async () => {
    const v = z.union([z.strictObject({ pinned: z.boolean() }), z.strictObject({ closed: z.boolean() }), z.strictObject({ board })]).parse(step);
    await mod.setTopic(u, id.parse(topicId), v); refresh();
  });
}

/* ---------- quản trị ---------- */
export async function adminStory(storyId: number, step: "an" | "hien" | "dau-trang"): Promise<State> {
  const u = await requireAdmin();
  return attempt(async () => {
    const s = id.parse(storyId);
    await (step === "dau-trang" ? admin.feature(u, s) : admin.setHidden(u, s, step === "an"));
    refresh();
  });
}
export async function adminUser(userId: number, change: { role?: Role; locked?: boolean }): Promise<State> {
  const me = await requireAdmin();
  return attempt(async () => {
    const v = z.object({ role: z.enum(["reader", "author", "mod", "admin"]).optional(), locked: z.boolean().optional() }).parse(change);
    if (v.role === undefined && v.locked === undefined) return;
    await admin.updateUser(me, id.parse(userId), v); refresh();
  });
}
