import type { Metadata } from "next";
import Link from "next/link";
import { startWriting } from "@/app/actions";
import { Cover } from "@/components/cover";
import { myStories } from "@/lib/services/studio";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Bàn viết" };
export default async function Desk() {
  const u = await requireUser("/viet");
  if (u.role === "reader") return (
    <section className="write"><div className="in"><div className="tx"><h1>Có truyện để trong ngăn kéo?</h1><p>Mở bàn viết, viết nháp thoải mái, ưng chương nào đăng chương đó. Tủ truyện và chỗ đang đọc của bạn vẫn giữ nguyên.</p><form action={startWriting}><button className="b">Mở bàn viết</button></form></div><img src="/art/ban-viet.svg" alt="" width="560" height="330" /></div></section>
  );
  const list = await myStories(u);
  return (
    <div className="in pg"><div className="hd"><h1>Bàn viết của {u.name}</h1><div className="acts"><Link className="sb" href="/viet/thong-ke">Thống kê</Link><Link className="b" href="/viet/moi">Truyện mới</Link></div></div>
      {list.length ? <ul className="tb">{list.map((s) => (
        <li key={s.id}><Cover title={s.title} scene={s.scene} /><div className="g"><strong><Link href={`/viet/${s.id}`}>{s.title}</Link></strong><small>{s.chapterCount} chương đã đăng, {s.drafts} bản nháp, {s.views.toLocaleString("vi-VN")} lượt đọc</small></div>
          {s.hidden ? <span className="bdg no">Quản trị đang ẩn</span> : s.chapterCount ? <Link className="sb" href={`/truyen/${s.slug}`}>Xem trên web</Link> : <span className="bdg">Chưa đăng</span>}</li>
      ))}</ul> : <p className="empty">Bàn còn trống. Bấm “Truyện mới” để đặt tên và chọn bìa.</p>}
    </div>
  );
}
