/**
 * Đổ dữ liệu mẫu: 8 truyện, 3 tài khoản để vào thử. Chạy lại từ đầu: npm run db:seed -- --reset
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import { chapters, comments, loginFailures, stories, users, type Role } from "../src/lib/db/schema";
import { DEMO, DEMO_PASSWORD } from "../src/lib/demo";
import { GENRES, type Genre, type Scene } from "../src/lib/domain/catalog";
import { feature } from "../src/lib/services/admin";
import { register } from "../src/lib/services/auth";
import { createChapter, createStory, publishChapter, saveChapter } from "../src/lib/services/studio";
import data from "./seed-data.json";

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
  await person("Bạn đọc thử", "reader", DEMO["doc-gia"].email, DEMO_PASSWORD);

  const HOUR = 3_600_000, now = Date.now();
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
      const at = new Date(now - (2 + i * 9 + (published - 1 - n) * 24 * 7) * HOUR);
      await db().update(chapters).set({ publishedAt: at }).where(eq(chapters.id, id));
      await db().update(stories).set({ lastPublishedAt: at }).where(eq(stories.id, storyId));
      newest = id;
    }
    for (const [n, c] of s.comments.entries()) {
      const userId = await person(c.name, "reader");
      await db().insert(comments).values({ chapterId: newest, userId, body: c.body, createdAt: new Date(now - (n + 1) * 40 * 60_000 - i * 8 * HOUR) });
    }
    if (i === 0) await feature(storyId);
  }
  console.log(`Đã tạo ${data.length} truyện. Tài khoản thử, mật khẩu ${DEMO_PASSWORD}:`);
  for (const d of Object.values(DEMO)) console.log(`  ${d.label}: ${d.email}`);
}
await db().$client.end();
