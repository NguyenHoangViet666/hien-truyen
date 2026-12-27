import type { Metadata } from "next";
import Link from "next/link";
import { Books } from "@/components/bits";
import { shelfOf } from "@/lib/services/library";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tủ của tôi" };
export default async function Tu() {
  const u = await requireUser("/tu"), items = await shelfOf(u.id);
  const at = new Map(items.map((i) => [i.id, i]));
  return (
    <section className="shelf"><div className="in">
      <div className="tools"><h1>Tủ của tôi</h1></div>
      {items.length ? <Books items={items} extra={(b) => { const i = at.get(b.id)!; return i.position ? <><span>Đang đọc chương {i.position} trên {i.chapterCount}</span><div className="pct"><i style={{ width: `${Math.min(100, ((i.position - 1 + (i.percent ?? 0) / 100) / i.chapterCount) * 100)}%` }} /></div></> : <span>Chưa đọc</span>; }} />
        : <p className="none">Tủ đang trống. Mở một truyện rồi bấm “Cất vào tủ” để thấy nó ở đây. <Link href="/kho">Xem kho truyện</Link></p>}
    </div></section>
  );
}
