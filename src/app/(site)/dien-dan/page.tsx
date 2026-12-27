import type { Metadata } from "next";
import Link from "next/link";
import { Edge } from "@/components/bits";
import { Pager } from "@/components/desk";
import { TopicList } from "@/components/topics";
import { BOARDS, BOARD_KEYS, isBoard } from "@/lib/domain/forum";
import { boardCounts, topicList } from "@/lib/services/forum";

export const metadata: Metadata = { title: "Diễn đàn", description: "Bàn truyện, tìm truyện, hỏi nghề viết." };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Forum({ searchParams }: PageProps<"/dien-dan">) {
  const p = await searchParams, m = one(p.muc), board = isBoard(m) ? m : undefined, q = one(p.q).slice(0, 80), page = Math.min(1000, Math.max(1, Number.parseInt(one(p.trang)) || 1));
  const [{ items, total, pages }, counts] = await Promise.all([topicList({ board, q, page }), boardCounts()]);
  const url = (c: { muc?: string; trang?: string }) => { const s = new URLSearchParams(Object.entries({ muc: board ?? "", q, ...c }).filter(([, v]) => v)).toString(); return s ? `/dien-dan?${s}` : "/dien-dan"; };
  return (
    <>
      <section className="porch"><div className="in"><div className="tx"><h1>Diễn đàn</h1><p>{board ? BOARDS[board].note : "Đọc xong mà còn ấm ức thì ra đây ngồi. Trà có sẵn, cáo hơi khó tính."}</p>
        <Link className="b" href={`/dien-dan/moi${board ? `?muc=${board}` : ""}`}>Mở chủ đề</Link></div><img src="/art/hien.svg" alt="" width="640" height="360" /></div><Edge fill="var(--bg)" /></section>
      <div className="in pg fo">
        <div className="tools"><nav className="acts" aria-label="Mục"><Link className="sb" scroll={false} href={url({ muc: "" })} aria-current={board ? undefined : "true"}>Tất cả</Link>{BOARD_KEYS.map((b) => <Link key={b} className="sb" scroll={false} href={url({ muc: b })} aria-current={b === board ? "true" : undefined}>{BOARDS[b].name} <small>{counts.get(b) ?? 0}</small></Link>)}</nav>
          <form action="/dien-dan" role="search" key={q}>{board && <input type="hidden" name="muc" value={board} />}<input className="ta" name="q" type="search" defaultValue={q} placeholder="Tìm chủ đề" aria-label="Tìm chủ đề" /><button className="sb">Tìm</button></form></div>
        {items.length ? <TopicList items={items} /> : <p className="empty">{q ? <>Không có chủ đề nào khớp với “{q}”. <Link href="/dien-dan">Xem tất cả</Link></> : "Mục này chưa có ai mở lời. Bạn mở trước đi."}</p>}
        <Pager page={page} pages={pages} note={`${total} chủ đề`} url={(n) => url({ trang: String(n) })} />
      </div>
    </>
  );
}
