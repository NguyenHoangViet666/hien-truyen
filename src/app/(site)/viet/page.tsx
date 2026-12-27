import type { Metadata } from "next";
import Link from "next/link";
import { startWriting } from "@/app/actions";
import { Cover } from "@/components/cover";
import { Nums, StudioDesk } from "@/components/desk";
import { Inbox } from "@/components/inbox";
import { finishRate, versus } from "@/lib/domain/chart";
import { timeLabel } from "@/lib/domain/time";
import { authorStats } from "@/lib/services/stats";
import { inbox, myStories, recentDrafts } from "@/lib/services/studio";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Bàn viết" };
const vn = (n: number) => n.toLocaleString("vi-VN");

export default async function Studio() {
  const u = await requireUser("/viet");
  if (u.role === "reader") return (
    <section className="write"><div className="in"><div className="tx"><h1>Có truyện để trong ngăn kéo?</h1><p>Mở bàn viết, viết nháp thoải mái, ưng chương nào đăng chương đó. Tủ truyện và chỗ đang đọc của bạn vẫn giữ nguyên.</p><form action={startWriting}><button className="b">Mở bàn viết</button></form></div><img src="/art/ban-viet.svg" alt="" width="560" height="330" /></div></section>
  );
  const [list, drafts, waiting, t] = await Promise.all([myStories(u), recentDrafts(u, 3), inbox(u, true, 1, 3), authorStats(u.id, 7)]), now = new Date(), rate = finishRate(t);
  return (
    <StudioDesk user={u} here="/viet"><h1>Bàn viết của {u.name}</h1>
      {list.length === 0 ? <><p className="lead">Bàn còn trống. Đặt tên và chọn bìa cho truyện đầu tiên, tên đổi lúc nào cũng được.</p><Link className="b" href="/viet/moi">Truyện mới</Link></> : <>
        {drafts.length > 0 && <section><h2>Viết tiếp</h2><div className="dr">{drafts.map((d) => <Link key={d.id} href={`/viet/${d.storyId}/${d.id}`}><Cover title={d.story} scene={d.scene} /><span><b>{d.title}</b><small>Chương {d.position}, {d.words ? `${vn(d.words)} từ` : "chưa có chữ"}</small><small>Sửa lần cuối {timeLabel(d.updatedAt, now).toLowerCase()}</small></span></Link>)}</div></section>}
        <section><h2>7 ngày qua</h2><Nums items={[
          { label: "Lượt đọc", value: vn(t.views), hint: versus(t.views, t.before, "7 ngày") },
          { label: "Đọc tới cuối chương", value: rate === null ? "Chưa có" : `${rate}%`, hint: `${vn(t.finishes)} lượt đọc hết` },
          { label: "Bình luận mới", value: vn(t.comments), hint: waiting.total ? `${waiting.total} câu chờ bạn trả lời` : "Đã trả lời hết" },
          { label: "Đang cất trong tủ", value: vn(t.followers), hint: "Tính tới lúc này" },
        ]} /></section>
        {waiting.items.length > 0 && <section><div className="hd"><h2>Chờ bạn trả lời</h2>{waiting.total > waiting.items.length && <Link className="sb" href="/viet/binh-luan">Xem cả {waiting.total}</Link>}</div><Inbox items={waiting.items} /></section>}
        <section><div className="hd"><h2>Truyện của bạn</h2><Link className="b" href="/viet/moi">Truyện mới</Link></div><ul className="tb">{list.map((s) => (
          <li key={s.id}><Cover title={s.title} scene={s.scene} /><div className="g"><strong><Link href={`/viet/${s.id}`}>{s.title}</Link></strong><small>{s.chapterCount} chương đã đăng, {s.drafts} bản nháp, {vn(s.views)} lượt đọc</small></div>
            {s.hidden ? <span className="bdg no">Quản trị đang ẩn</span> : s.chapterCount ? <Link className="sb" href={`/truyen/${s.slug}`}>Xem trên web</Link> : <span className="bdg">Chưa đăng</span>}</li>
        ))}</ul></section></>}
    </StudioDesk>
  );
}
