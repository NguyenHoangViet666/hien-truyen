import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "mysql://hien:hien@localhost:3306/hien_truyen_test";
const { DEMO } = await import("@/lib/demo");
const { db } = await import("@/lib/db");
const s = await import("@/lib/db/schema");
const auth = await import("@/lib/services/auth");
const catalog = await import("@/lib/services/catalog");
const lib = await import("@/lib/services/library");
const studio = await import("@/lib/services/studio");
const admin = await import("@/lib/services/admin");

const input = { title: "Hiệu sách trên lưng rùa", summary: "Tóm tắt", schedule: "", scene: "rua" as const, finished: false, genres: ["hai" as const, "ky-ao" as const] };
const person = async (name: string) => ({ id: await auth.register({ name, email: `${name}@vd.vn`, password: "matkhau123" }), name });
let an: { id: number; name: string }, binh: typeof an;

beforeAll(async () => { await migrate(db(), { migrationsFolder: "drizzle" }); }, 60_000);
beforeEach(async () => {
  for (const t of [s.stories, s.loginFailures, s.users]) await db().delete(t);
  [an, binh] = [await person("An"), await person("Binh")];
});
afterAll(() => db().$client.end());

const story = async (published: number, drafts = 0, title = input.title) => {
  const id = await studio.createStory(an, { ...input, title }), ch: number[] = [];
  for (let i = 0; i < published + drafts; i++) {
    const c = await studio.createChapter(an, id, `Chương ${i + 1}`);
    await studio.saveChapter(an, c, { title: `Chương ${i + 1}`, body: `Nội dung ${i + 1}`, rev: 1 });
    if (i < published) await studio.publishChapter(an, c);
    ch.push(c);
  }
  return { id, ch };
};
const positions = async (storyId: number) => (await db().select().from(s.chapters).where(eq(s.chapters.storyId, storyId)).orderBy(s.chapters.position)).map((c) => [c.id, c.position]);

describe("đăng nhập", () => {
  it("đúng thì vào, sai thì báo chung chung", async () => {
    expect(await auth.login("AN@vd.vn", "matkhau123")).toBe(an.id);
    await expect(auth.login("an@vd.vn", "sai")).rejects.toThrow("Email hoặc mật khẩu không đúng");
    await expect(auth.login("khong-co@vd.vn", "sai")).rejects.toThrow("Email hoặc mật khẩu không đúng");
  });
  it("trùng email thì từ chối", () => expect(auth.register({ name: "X", email: "An@VD.vn", password: "matkhau123" })).rejects.toThrow("đã có tài khoản"));
  it("sai 8 lần thì chặn, kể cả mật khẩu đúng", async () => {
    for (let i = 0; i < 8; i++) await expect(auth.login("an@vd.vn", "sai")).rejects.toThrow("không đúng");
    await expect(auth.login("an@vd.vn", "matkhau123")).rejects.toThrow("Sai quá nhiều lần");
  });
  it("khóa tài khoản thì phiên đang mở mất hiệu lực", async () => {
    const { token } = await auth.openSession(an.id);
    expect((await auth.userOfSession(token))?.name).toBe("An");
    await admin.updateUser(binh.id, an.id, { locked: true });
    expect(await auth.userOfSession(token)).toBeNull();
    await expect(auth.login("an@vd.vn", "matkhau123")).rejects.toThrow("bị khóa");
  });
});

describe("bàn viết", () => {
  it("người khác không xem, không sửa, không đăng được", async () => {
    const { id, ch } = await story(0, 1);
    expect(await studio.myStory(binh, id)).toBeNull();
    expect(await studio.myChapter(binh, ch[0]!)).toBeNull();
    await expect(studio.updateStory(binh, id, input)).rejects.toThrow("Không tìm thấy");
    await expect(studio.saveChapter(binh, ch[0]!, { title: "x", body: "x", rev: 2 })).rejects.toThrow("Không tìm thấy");
    await expect(studio.publishChapter(binh, ch[0]!)).rejects.toThrow("Không tìm thấy");
    await expect(studio.deleteChapter(binh, ch[0]!)).rejects.toThrow("Không tìm thấy");
    await expect(studio.deleteStory(binh, id)).rejects.toThrow("Không tìm thấy");
  });
  it("hai tab lưu cùng lúc không ghi đè nhau", async () => {
    const { ch } = await story(0, 1);
    await studio.saveChapter(an, ch[0]!, { title: "Tab 1", body: "mới", rev: 2 });
    await expect(studio.saveChapter(an, ch[0]!, { title: "Tab 2", body: "cũ", rev: 2 })).rejects.toThrow("tab khác");
    expect((await studio.myChapter(an, ch[0]!))?.title).toBe("Tab 1");
  });
  it("đăng cùng lúc hai lần chỉ tính một", async () => {
    const { id, ch } = await story(0, 1);
    const r = await Promise.allSettled([studio.publishChapter(an, ch[0]!), studio.publishChapter(an, ch[0]!)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await studio.myStory(an, id))?.chapterCount).toBe(1);
  });
  it("gỡ hết chương thì truyện rời trang công khai", async () => {
    const { id, ch } = await story(1);
    expect((await catalog.searchStories({})).total).toBe(1);
    await expect(studio.deleteStory(an, id)).rejects.toThrow("Gỡ hết");
    await studio.unpublishChapter(an, ch[0]!);
    expect((await catalog.searchStories({})).total).toBe(0);
    await studio.deleteStory(an, id);
    expect(await positions(id)).toEqual([]);
  });
  it("xóa và đổi chỗ bản nháp giữ số chương liền nhau", async () => {
    const { id, ch } = await story(1, 3);
    await studio.moveChapter(an, ch[3]!, -1);
    expect(await positions(id)).toEqual([[ch[0], 1], [ch[1], 2], [ch[3], 3], [ch[2], 4]]);
    await studio.deleteChapter(an, ch[1]!);
    expect(await positions(id)).toEqual([[ch[0], 1], [ch[3], 2], [ch[2], 3]]);
    await expect(studio.moveChapter(an, ch[3]!, -1)).rejects.toThrow("bản nháp");
  });
  it("trùng tên thì slug khác nhau", async () => { await story(1); await story(1); const { items } = await catalog.searchStories({}); expect(new Set(items.map((x) => x.slug)).size).toBe(2); });
});

describe("trang công khai", () => {
  it("tìm không dấu, lọc thể loại, ký tự % không phá tìm kiếm", async () => {
    await story(1); await story(1, 0, "Đường ra biển");
    const n = async (f: Parameters<typeof catalog.searchStories>[0]) => (await catalog.searchStories(f)).total;
    expect(await n({ q: "lung rua" })).toBe(1); expect(await n({ q: "đường" })).toBe(1); expect(await n({ q: "duong" })).toBe(1);
    expect(await n({ q: "%" })).toBe(0); expect(await n({ genre: "hai" })).toBe(2); expect(await n({ genre: "bi-an" })).toBe(0); expect(await n({ state: "xong" })).toBe(0);
  });
  it("bản nháp không lọt ra ngoài", async () => {
    const { ch } = await story(1, 1);
    const st = (await catalog.storyBySlug("hieu-sach-tren-lung-rua"))!;
    expect(st.chapters.map((c) => c.id)).toEqual([ch[0]]);
    expect(await catalog.chapterBody(ch[1]!)).toBeNull();
    await expect(lib.addComment(binh.id, ch[1]!, "hé lô")).rejects.toThrow("không còn");
    await expect(lib.saveProgress(binh.id, ch[1]!, 50)).rejects.toThrow("không còn");
  });
  it("truyện bị ẩn biến mất khỏi mọi chỗ", async () => {
    const { id, ch } = await story(1);
    await lib.setShelf(binh.id, id, true); await lib.saveProgress(binh.id, ch[0]!, 40);
    expect(await lib.shelfOf(binh.id)).toHaveLength(1);
    await admin.feature(id); await admin.setHidden(id, true);
    expect(await catalog.storyBySlug("hieu-sach-tren-lung-rua")).toBeNull();
    expect(await catalog.featuredStory()).toBeNull(); expect(await catalog.latestChapters(5)).toEqual([]);
    expect(await lib.shelfOf(binh.id)).toEqual([]); expect(await lib.lastReading(binh.id)).toBeNull();
    await expect(admin.feature(id)).rejects.toThrow("công khai");
  });
  it("đọc tới cuối thì đánh dấu đã đọc", async () => {
    const { id, ch } = await story(2);
    await lib.saveProgress(binh.id, ch[0]!, 50); expect((await lib.readChapterIds(binh.id, id)).size).toBe(0);
    await lib.saveProgress(binh.id, ch[0]!, 100); await lib.saveProgress(binh.id, ch[1]!, 10);
    expect([...(await lib.readChapterIds(binh.id, id))]).toEqual([ch[0]]);
    expect(await lib.lastReading(binh.id)).toMatchObject({ position: 2, percent: 10 });
  });
});

describe("bình luận và quản trị", () => {
  it("báo cáo, ẩn, và chặn gửi dồn dập", async () => {
    const { ch } = await story(1);
    for (let i = 0; i < 5; i++) await lib.addComment(binh.id, ch[0]!, `Bình luận ${i}`);
    await expect(lib.addComment(binh.id, ch[0]!, "nữa")).rejects.toThrow("hơi nhanh");
    const [c] = await catalog.commentsOf({ chapterId: ch[0]! });
    await expect(lib.reportComment(binh.id, c!.id)).rejects.toThrow("của mình");
    await lib.reportComment(an.id, c!.id); await lib.reportComment(an.id, c!.id);
    expect(await admin.openReports()).toMatchObject([{ id: c!.id, count: 1 }]);
    await lib.deleteOwnComment(an.id, c!.id);
    expect(await catalog.commentsOf({ chapterId: ch[0]! })).toHaveLength(5);
    await admin.resolveReports(c!.id, true);
    expect(await catalog.commentsOf({ chapterId: ch[0]! })).toHaveLength(4); expect(await admin.openReports()).toEqual([]);
  });
  it("quản trị không tự hạ quyền mình", () => expect(admin.updateUser(an.id, an.id, { role: "reader" })).rejects.toThrow("chính mình"));
  it("bản trưng bày không cho khóa tài khoản mẫu", async () => {
    const id = await auth.register({ name: "Mẫu", email: DEMO["doc-gia"].email, password: "matkhau123" });
    process.env.DEMO_LOGIN = "1";
    try { await expect(admin.updateUser(an.id, id, { locked: true })).rejects.toThrow("Tài khoản mẫu"); } finally { delete process.env.DEMO_LOGIN; }
    await admin.updateUser(an.id, id, { locked: true });
  });
  it("chỉ một truyện ở đầu trang", async () => {
    const a = await story(1), b = await story(1);
    await admin.feature(a.id); await admin.feature(b.id);
    expect((await db().select({ n: sql<number>`count(*)`.mapWith(Number) }).from(s.stories).where(eq(s.stories.featured, true)))[0]!.n).toBe(1);
    expect((await catalog.featuredStory())?.id).toBe(b.id);
  });
});
