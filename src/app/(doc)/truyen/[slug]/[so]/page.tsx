import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CommentForm } from "@/components/client";
import { CommentList } from "@/components/comments";
import { Reader } from "@/components/reader";
import { parsePrefs } from "@/lib/domain/reader";
import { paragraphs } from "@/lib/domain/text";
import { chapterBody, commentsOf, repliesOf, storyBySlug } from "@/lib/services/catalog";
import { lastReading } from "@/lib/services/library";
import { currentUser } from "@/lib/session";

const load = cache(async (slug: string, so: string) => {
  const s = /^[1-9]\d{0,5}$/.test(so) ? await storyBySlug(slug) : null;
  const c = s?.chapters[Number(so) - 1];
  return s && c ? { s, c } : null;
});
export async function generateMetadata({ params }: PageProps<"/truyen/[slug]/[so]">): Promise<Metadata> {
  const p = await params, r = await load(p.slug, p.so);
  return r ? { title: `${r.c.title}, ${r.s.title}` } : {};
}

export default async function ChapterPage({ params }: PageProps<"/truyen/[slug]/[so]">) {
  const [p, u, jar] = await Promise.all([params, currentUser(), cookies()]);
  const r = await load(p.slug, p.so);
  if (!r) notFound();
  const { s, c } = r, here = `/truyen/${s.slug}`;
  const [body, cm, last] = await Promise.all([chapterBody(c.id), commentsOf({ chapterId: c.id }), u ? lastReading(u.id, s.id) : null]);
  if (body === null) notFound();
  const next = s.chapters[c.position], replies = await repliesOf(cm.map((x) => x.id));
  return (
    <Reader key={c.id} chapterId={c.id} title={s.title} home={here} signedIn={!!u} prev={c.position > 1 ? `${here}/${c.position - 1}` : null} next={next ? `${here}/${next.position}` : null}
      start={last?.position === c.position ? last.percent : 0} prefs={parsePrefs(jar.get("hien_doc")?.value)}
      after={<>
        <nav className="fin" aria-label="Chuyển chương"><Link className="b w" href={c.position > 1 ? `${here}/${c.position - 1}` : here}>{c.position > 1 ? "Chương trước" : "Mục lục"}</Link>{next ? <Link className="b" href={`${here}/${next.position}`}>Chương {next.position}: {next.title}</Link> : <Link className="b" href={here}>{s.finished ? "Hết truyện, về trang truyện" : "Hết chương mới, về trang truyện"}</Link>}</nav>
        <section className="cms" data-chapter={c.id}><h2>Bình luận</h2>{u ? <CommentForm chapterId={c.id} /> : <p style={{ marginBottom: 22 }}><Link href={`/dang-nhap?tiep=${encodeURIComponent(`${here}/${c.position}`)}`}>Đăng nhập</Link> để bình luận và lưu chỗ đang đọc.</p>}<CommentList rows={cm} replies={replies} authorId={s.authorId} me={u?.id} />{!cm.length && <p>Chưa có ai bình luận chương này.</p>}</section>
      </>}>
      <p className="no">Chương {c.position}</p><h1>{c.title}</h1><div className="t">{paragraphs(body).map((t, i) => <p key={i}>{t}</p>)}</div>
    </Reader>
  );
}
