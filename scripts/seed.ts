/**
 * Đổ dữ liệu mẫu: 8 truyện, 3 tài khoản để vào thử, bình luận và lượt đọc cũng là mẫu. Chạy lại từ đầu: npm run db:seed -- --reset
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { chapterDays, chapters, comments, loginFailures, notifications, stories, users, type Role } from "../src/lib/db/schema";
import { DEMO, DEMO_PASSWORD } from "../src/lib/demo";
import { GENRES, type Genre, type Scene } from "../src/lib/domain/catalog";
import { feature } from "../src/lib/services/admin";
import { day } from "../src/lib/domain/time";
import { register } from "../src/lib/services/auth";
import { addComment, saveProgress, setShelf } from "../src/lib/services/library";
import { createChapter, createStory, publishChapter, saveChapter } from "../src/lib/services/studio";
import raw from "./seed-data.json";

type Sample = (typeof raw)[number] & { bio?: string; comments: { name: string; body: string; reply?: string }[] };
const data: Sample[] = raw;

if (existsSync(".env")) process.loadEnvFile();
if (process.argv.includes("--if-demo") && process.env.DEMO_LOGIN !== "1") {
  console.log("Không phải bản trưng bày, không tạo dữ liệu mẫu.");
  process.exit(0);
}
const name = new URL(process.env.DATABASE_URL ?? "mysql://x/").pathname.slice(1);

if (process.argv.includes("--reset")) {
  if (process.env.NODE_ENV === "production" || !name.startsWith("hien_truyen")) throw new Error(`Không xóa dữ liệu của database "${name}"`);
  for (const t of [stories, loginFailures, users]) await db().delete(t);
}
if (await db().$count(users)) {
  console.log("Database đã có dữ liệu, bỏ qua. Thêm --reset để xóa và làm lại.");
} else {
  const genre = (label: string) => (Object.keys(GENRES) as Genre[]).find((k) => GENRES[k] === label)!;
  const people = new Map<string, number>();
  const person = async (who: string, role: Role, email = `${randomBytes(6).toString("hex")}@hientruyen.test`, password = randomBytes(18).toString("hex")) => {
    const known = people.get(who);
    if (known) return known;
    const id = await register({ name: who, email, password });
    await db().update(users).set({ role }).where(eq(users.id, id));
    people.set(who, id);
    return id;
  };
  await person("Ban quản trị", "admin", DEMO["quan-tri"].email, DEMO_PASSWORD);
  await person(data[0]!.author, "author", DEMO["tac-gia"].email, DEMO_PASSWORD);
  const demoReader = await person("Bạn đọc thử", "reader", DEMO["doc-gia"].email, DEMO_PASSWORD);

  await db().update(users).set({ bio: data[0]!.bio }).where(eq(users.id, people.get(data[0]!.author)!));

  const HOUR = 3_600_000, now = Date.now();
  /** Lượt đọc mẫu: đông lúc mới đăng rồi vơi dần, nhích lên cuối tuần. Cùng đầu vào thì luôn ra cùng số. */
  const sampleReads = async (chapterId: number, storyId: number, at: Date, crowd: number, keep: number) => {
    const rows = [];
    for (let age = 0, t = at.getTime(); t <= now; age++, t += 24 * HOUR) {
      const jitter = 0.7 + (((chapterId * 37 + age * 101) % 61) / 100), weekend = [0, 6].includes(new Date(t).getUTCDay()) ? 1.35 : 1;
      // Ngày cuối chưa trọn 24 giờ thì chỉ tính phần đã qua, tối thiểu một phần ba.
      const part = Math.min(1, Math.max(1 / 3, (now - t) / (24 * HOUR)));
      const views = Math.round(crowd * (0.35 + 0.9 * Math.exp(-age / 5)) * jitter * weekend * part);
      rows.push({ chapterId, day: day(new Date(t)), views, finishes: Math.round(views * keep) });
    }
    await db().insert(chapterDays).values(rows);
    await db().update(stories).set({ views: sql`${stories.views} + ${rows.reduce((n, r) => n + r.views, 0)}` }).where(eq(stories.id, storyId));
  };
  for (const [i, s] of data.entries()) {
    const author = { id: await person(s.author, "author"), name: s.author };
    const storyId = await createStory(author, { title: s.title, summary: s.summary, schedule: s.schedule, finished: s.finished, scene: s.scene as Scene, genres: s.genres.map(genre) });
    const published = s.chapters.filter((c) => c.body).length;
    let newest = 0;
    for (const [n, c] of s.chapters.entries()) {
      const id = await createChapter(author, storyId, c.title);
      if (!c.body) continue;
      await saveChapter(author, id, { title: c.title, body: c.body, rev: 1 });
      await publishChapter(author, id);
      const at = new Date(now - (2 + i * 9 + (published - 1 - n) * 24 * (i === 0 ? 40 : 7)) * HOUR);
      await db().update(chapters).set({ publishedAt: at }).where(eq(chapters.id, id));
      await db().update(stories).set({ lastPublishedAt: at }).where(eq(stories.id, storyId));
      await db().update(notifications).set({ createdAt: at }).where(eq(notifications.chapterId, id));
      await sampleReads(id, storyId, at, 46 - i * 4, 0.82 - n * 0.09);
      // Độc giả mẫu theo dõi hai truyện từ chương đầu, nên chương sau lên là có thông báo.
      if (n === 0 && ["cao", "ma"].includes(s.scene)) { await setShelf(demoReader, storyId, true); await saveProgress(demoReader, id, 100); }
      newest = id;
    }
    for (const [n, c] of s.comments.entries()) {
      const userId = await person(c.name, "reader");
      const at = new Date(now - (n + 1) * 40 * 60_000 - i * 8 * HOUR);
      const said = async (id: number, when: Date) => {
        await db().update(comments).set({ createdAt: when }).where(eq(comments.id, id));
        await db().update(notifications).set({ createdAt: when }).where(eq(notifications.commentId, id));
      };
      const id = await addComment(userId, newest, c.body);
      await said(id, at);
      if (c.reply) await said(await addComment(author.id, newest, c.reply, id), new Date(at.getTime() + 25 * 60_000));
      if (userId !== demoReader) await setShelf(userId, storyId, true);
    }
    if (i === 0) await feature(storyId);
  }
  console.log(`Đã tạo ${data.length} truyện. Tài khoản thử, mật khẩu ${DEMO_PASSWORD}:`);
  for (const d of Object.values(DEMO)) console.log(`  ${d.label}: ${d.email}`);
}
await db().$client.end();
