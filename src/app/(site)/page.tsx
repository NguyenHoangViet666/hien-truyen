import Link from "next/link";
import { Books, Edge } from "@/components/bits";
import { Cover } from "@/components/cover";
import { TopicList } from "@/components/topics";
import { GENRES } from "@/lib/domain/catalog";
import { resumeAt } from "@/lib/domain/reader";
import { liveTopics } from "@/lib/services/forum";
import { timeLabel } from "@/lib/domain/time";
import { featuredStory, latestChapters, searchStories } from "@/lib/services/catalog";
import { lastReading } from "@/lib/services/library";
import { currentUser } from "@/lib/session";

export default async function Home() {
  const u = await currentUser();
  const [top, shelf, fresh, talk, last] = await Promise.all([featuredStory(), searchStories({}, 8), latestChapters(6), liveTopics(3), u ? lastReading(u.id) : null]);
  const now = new Date();
  return (
    <>
      <section className="hero">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <image href="/art/bien.svg" width="1600" height="900" />
          {(!top || top.scene === "ga") && <g className="run"><image href="/art/tau.svg" x="300" y="583" width="911" height="136" /></g>}
          <image href="/art/song.svg" width="1600" height="900" />
          <path d="M0 858q50-24 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0v50H0z" style={{ fill: "var(--sea)" }} />
        </svg>
        <div className="in">
          <h1>{top?.title ?? "Hiên Truyện"}</h1>
          <p>{top?.summary ?? "Chưa có truyện nào được đăng. Bạn có thể là người đầu tiên."}</p>
          <div className="row">
            {top ? <><Link className="b" href={`/truyen/${top.slug}/1`}>Đọc chương 1</Link><Link className="b w" href={`/truyen/${top.slug}`}>Xem truyện</Link></> : <Link className="b" href="/viet">Viết truyện</Link>}
            {last && <Link className="b w" href={`/truyen/${last.slug}/${resumeAt(last)}`}>Đọc tiếp {last.id === top?.id ? "" : `${last.title}, `}chương {resumeAt(last)}</Link>}
          </div>
        </div>
        {top && top.scene !== "ga" && <Link className="stand2" href={`/truyen/${top.slug}`}><Cover title={top.title} scene={top.scene} /></Link>}
      </section>
      <section className="shelf"><div className="in">
        <div className="tools"><h2>Mới lên kệ</h2>
          <form action="/kho" role="search"><input id="q" name="q" type="search" placeholder="Tìm tên truyện, tác giả" aria-label="Tìm truyện" /><button className="b">Tìm</button></form></div>
        <nav className="chips" aria-label="Thể loại">{Object.entries(GENRES).map(([k, v]) => <Link key={k} href={`/kho?the-loai=${k}`}>{v}</Link>)}</nav>
        {shelf.items.length ? <Books items={shelf.items} /> : <p className="none">Kệ đang trống.</p>}
        {shelf.total > shelf.items.length && <div className="more"><Link className="b w" href="/kho">Xem cả {shelf.total} truyện</Link></div>}
      </div></section>
      {fresh.length > 0 && <section className="new"><div className="in"><h2>Chương mới lên</h2><ol>
        {fresh.map((c) => <li key={c.id}><Link href={`/truyen/${c.slug}/${c.chapterCount}`}><Cover title={c.title} scene={c.scene} /><span><strong>{c.chapterTitle}</strong><small>Chương {c.chapterCount}, {c.title}</small></span><time dateTime={c.publishedAt!.toISOString()}>{timeLabel(c.publishedAt!, now)}</time></Link></li>)}
      </ol></div></section>}
      <Edge fill="var(--porch)" />
      <section className="porch"><div className="in"><div className="tx"><h2>Đang bàn dưới hiên</h2><p>Đoán cốt truyện, xin gợi ý, hỏi nghề viết.</p><div className="row"><Link className="b" href="/dien-dan">Vào diễn đàn</Link></div></div><img src="/art/hien.svg" alt="" width="640" height="360" /></div>
        <div className="in"><TopicList items={talk} now={now} /></div><Edge fill="var(--sun)" /></section>
      <section className="write"><div className="in"><div className="tx"><h2>Có truyện để trong ngăn kéo?</h2><p>Viết nháp ở đây, đăng từng chương một, đổi bìa lúc nào cũng được. Độc giả bình luận ngay dưới chương vừa đọc.</p><Link className="b" href="/viet">Viết truyện</Link></div><img src="/art/ban-viet.svg" alt="" width="560" height="330" /></div></section>
    </>
  );
}
