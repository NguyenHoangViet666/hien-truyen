import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Books, Edge } from "@/components/bits";
import { ShelfButton } from "@/components/client";
import { CommentList } from "@/components/comments";
import { Cover } from "@/components/cover";
import { TopicList } from "@/components/topics";
import { GENRES, SCENES } from "@/lib/domain/catalog";
import { resumeAt } from "@/lib/domain/reader";
import { readingMinutes } from "@/lib/domain/text";
import { commentsOf, similarStories, storyBySlug } from "@/lib/services/catalog";
import { topicsOfStory } from "@/lib/services/forum";
import { lastReading, onShelf, readChapterIds } from "@/lib/services/library";
import { currentUser } from "@/lib/session";

const load = cache(storyBySlug);
export async function generateMetadata({ params }: PageProps<"/truyen/[slug]">): Promise<Metadata> {
  const s = await load((await params).slug);
  return s ? { title: s.title, description: s.summary } : {};
}

export default async function StoryPage({ params, searchParams }: PageProps<"/truyen/[slug]">) {
  const [{ slug }, sp, u] = await Promise.all([params, searchParams, currentUser()]);
  const s = await load(slug);
  if (!s) notFound();
  const [near, talk, cm, saved, last, read] = await Promise.all([similarStories(s), topicsOfStory(s.id, 3), commentsOf({ storyId: s.id }, 5), u ? onShelf(u.id, s.id) : null, u ? lastReading(u.id, s.id) : null, u ? readChapterIds(u.id, s.id) : new Set<number>()]);
  const newest = sp.xep === "moi", list = newest ? s.chapters.toReversed() : s.chapters, here = `/truyen/${s.slug}`, at = last ? resumeAt(last) : 1;
  return (
    <>
      <section className="top" style={{ background: SCENES[s.scene].band }}><div className="in"><Cover title={s.title} scene={s.scene} morph={s.slug} />
        <div><h1>{s.title}</h1><p className="by"><Link href={`/tac-gia/${s.authorId}`}>{s.author}</Link></p><p className="syn">{s.summary}</p>
          <ul className="tags">{s.genres.map((g) => <li key={g}>{GENRES[g]}</li>)}<li>{s.chapterCount} chương</li><li>{s.finished ? "Đã hoàn thành" : s.schedule ? `Đang ra, ${s.schedule}` : "Đang ra"}</li></ul>
          <div className="row"><Link className="b" style={{ background: "var(--sun)", color: "var(--plum)", boxShadow: "0 4px 0 #0005" }} href={`${here}/${at}`}>{last ? `Đọc tiếp chương ${at}` : "Đọc chương 1"}</Link><ShelfButton storyId={s.id} on={saved} back={here} />{u?.id === s.authorId && <Link className="b w" href={`/viet/${s.id}`}>Sửa truyện</Link>}</div>
        </div></div><Edge fill="var(--bg)" /></section>
      <div className="in body">
        <section><div className="hd"><h2>Mục lục</h2>{s.chapters.length > 1 && <Link className="sb" scroll={false} href={newest ? here : `${here}?xep=moi`}>{newest ? "Cũ nhất trước" : "Mới nhất trước"}</Link>}</div>
          <ol className="ch">{list.map((c) => <li key={c.id}><Link href={`${here}/${c.position}`}><i>{c.position}</i><b>{c.title}</b><small>{read.has(c.id) ? "Đã đọc" : `${readingMinutes(c.words)} phút đọc`}</small></Link></li>)}</ol></section>
        <section><div className="hd"><h2>Độc giả nói gì</h2></div>{cm.length ? <CommentList rows={cm} authorId={s.authorId} me={u?.id} showChapter /> : <p className="empty">Chưa có bình luận. Đọc xong một chương rồi viết vài dòng nhé.</p>}
          <div className="hd" style={{ marginTop: 40 }}><h2>Ở diễn đàn</h2><Link className="sb" href={`/dien-dan/moi?truyen=${s.slug}`}>Mở chủ đề</Link></div>{talk.length ? <TopicList items={talk} cover={false} /> : <p className="empty">Chưa có chủ đề nào về truyện này.</p>}</section>
      </div>
      {near.length > 0 && <><Edge fill="var(--sea)" /><section className="shelf"><div className="in"><h2 style={{ marginBottom: 30 }}>Cùng kệ với truyện này</h2><Books items={near} morph={false} /></div></section></>}
    </>
  );
}
