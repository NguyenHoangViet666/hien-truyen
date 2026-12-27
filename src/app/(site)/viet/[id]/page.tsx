import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewChapter } from "@/components/client";
import { ChapterRows, DeleteStory, StoryForm } from "@/components/studio";
import { myStory } from "@/lib/services/studio";
import { requireAuthor } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa truyện" };
export default async function EditStory({ params }: PageProps<"/viet/[id]">) {
  const { id } = await params, u = await requireAuthor(`/viet/${id}`);
  const s = /^\d{1,9}$/.test(id) ? await myStory(u, Number(id)) : null;
  if (!s) notFound();
  return (
    <div className="in pg"><p><Link href="/viet">Bàn viết</Link></p>
      <div className="hd"><h1>{s.title}</h1>{s.chapterCount > 0 && !s.hidden && <Link className="sb" href={`/truyen/${s.slug}`}>Xem trên web</Link>}</div>
      {s.hidden && <p className="err" style={{ marginBottom: 20 }}>Quản trị đang ẩn truyện này. Bạn vẫn viết và sửa được, độc giả thì chưa thấy.</p>}
      <section style={{ marginBottom: 60 }}><h2>Chương</h2><p className="lead" style={{ marginBottom: 6 }}>Chương đăng lần lượt theo số. Muốn gỡ thì gỡ từ chương mới nhất.</p>
        {s.chapters.length ? <ChapterRows storyId={s.id} rows={s.chapters} /> : <p className="empty">Chưa có chương nào. Đặt tên cho chương đầu tiên bên dưới.</p>}<NewChapter storyId={s.id} /></section>
      <section><h2 style={{ marginBottom: 22 }}>Thông tin truyện</h2><StoryForm id={s.id} value={{ title: s.title, summary: s.summary, schedule: s.schedule, scene: s.scene, finished: s.finished, genres: s.genres }} /></section>
      {s.chapterCount === 0 && <p className="acts" style={{ marginTop: 50 }}><DeleteStory id={s.id} /></p>}
    </div>
  );
}
