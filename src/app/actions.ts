"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO, demoOn } from "@/lib/demo";
import { GENRE_KEYS, SCENE_KEYS } from "@/lib/domain/catalog";
import { safeNext } from "@/lib/domain/text";
import { UserError } from "@/lib/errors";
import { mustOwn, updateProfile } from "@/lib/services/account";
import * as admin from "@/lib/services/admin";
import * as auth from "@/lib/services/auth";
import * as library from "@/lib/services/library";
import * as notify from "@/lib/services/notify";
import * as studio from "@/lib/services/studio";
import { currentUser, requireAdmin, requireAuthor, requireUser, sessionToken, signInAs, signOutNow } from "@/lib/session";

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
  redirect(next !== "/" ? next : role === "tac-gia" ? "/viet" : role === "quan-tri" ? "/quan-tri" : "/");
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
export async function commentStep(commentId: number, step: "xoa" | "bao-cao"): Promise<State> {
  const u = await currentUser();
  if (!u) return { error: "Đăng nhập để báo cáo" };
  return attempt(async () => {
    if (step === "xoa") { await library.deleteOwnComment(u.id, id.parse(commentId)); refresh(); return; }
    await library.reportComment(u.id, id.parse(commentId));
    return { ok: "Đã báo cáo" };
  });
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

/* ---------- quản trị ---------- */
export async function adminStory(storyId: number, step: "an" | "hien" | "dau-trang"): Promise<State> {
  await requireAdmin();
  return attempt(async () => {
    const s = id.parse(storyId);
    await (step === "dau-trang" ? admin.feature(s) : admin.setHidden(s, step === "an"));
    refresh();
  });
}
export async function adminReport(commentId: number, hide: boolean): Promise<State> {
  await requireAdmin();
  return attempt(async () => { await admin.resolveReports(id.parse(commentId), z.boolean().parse(hide)); refresh(); });
}
export async function adminUser(userId: number, change: { role?: "reader" | "author" | "admin"; locked?: boolean }): Promise<State> {
  const me = await requireAdmin();
  return attempt(async () => {
    const v = z.object({ role: z.enum(["reader", "author", "admin"]).optional(), locked: z.boolean().optional() }).parse(change);
    if (v.role === undefined && v.locked === undefined) return;
    await admin.updateUser(me.id, id.parse(userId), v); refresh();
  });
}
