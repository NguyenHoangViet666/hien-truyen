import type { Metadata } from "next";
import Link from "next/link";
import { DayChart } from "@/components/day-chart";
import { finishRate } from "@/lib/domain/chart";
import { authorStats, RANGES, type Range } from "@/lib/services/stats";
import { myStories } from "@/lib/services/studio";
import { requireAuthor } from "@/lib/session";

export const metadata: Metadata = { title: "Thống kê" };
const vn = (n: number) => n.toLocaleString("vi-VN");
const day = (d: string) => d.split("-").reverse().join("/");

export default async function Stats({ searchParams }: PageProps<"/viet/thong-ke">) {
  const u = await requireAuthor("/viet/thong-ke"), sp = await searchParams;
  const range: Range = RANGES.find((r) => String(r) === sp.ngay) ?? 30;
  const live = (await myStories(u)).filter((s) => s.chapterCount > 0), story = live.find((s) => String(s.id) === sp.truyen);
  const t = await authorStats(u.id, range, story?.id), rate = finishRate(t);
  const url = (r: number, id?: number) => { const q = new URLSearchParams({ ...(r !== 30 && { ngay: String(r) }), ...(id && { truyen: String(id) }) }).toString(); return `/viet/thong-ke${q ? `?${q}` : ""}`; };
  const change = t.before ? Math.round(((t.views - t.before) / t.before) * 100) : null;
  return (
    <div className="in pg"><p><Link href="/viet">Bàn viết</Link></p><h1>Thống kê</h1>
      {live.length ? <>
        <div className="flt"><nav className="acts" aria-label="Khoảng thời gian">{RANGES.map((r) => <Link key={r} className="sb" scroll={false} href={url(r, story?.id)} aria-current={r === range ? "true" : undefined}>{r} ngày</Link>)}</nav>
          {live.length > 1 && <nav className="acts" aria-label="Truyện"><Link className="sb" scroll={false} href={url(range)} aria-current={story ? undefined : "true"}>Mọi truyện</Link>{live.map((s) => <Link key={s.id} className="sb" scroll={false} href={url(range, s.id)} aria-current={s === story ? "true" : undefined}>{s.title}</Link>)}</nav>}</div>
        <dl className="nums">
          <div><dt>Lượt đọc</dt><dd>{vn(t.views)}</dd><dd className="hint">{change === null ? `Chưa có số liệu ${range} ngày trước đó` : change === 0 ? `Bằng ${range} ngày trước đó` : `${change > 0 ? "Tăng" : "Giảm"} ${Math.abs(change)}% so với ${range} ngày trước đó`}</dd></div>
          <div><dt>Đọc tới cuối chương</dt><dd>{rate === null ? "Chưa có" : `${rate}%`}</dd><dd className="hint">{vn(t.finishes)} lượt đọc hết</dd></div>
          <div><dt>Bình luận</dt><dd>{vn(t.comments)}</dd><dd className="hint">Không tính của bạn</dd></div>
          <div><dt>Đang cất trong tủ</dt><dd>{vn(t.followers)}</dd><dd className="hint">Tính tới lúc này</dd></div>
        </dl>
        <section><h2>Lượt đọc theo ngày</h2><DayChart key={`${range}-${story?.id}`} days={t.days} />
          <details><summary>Xem dạng bảng</summary><table className="nt2"><thead><tr><th>Ngày</th><th>Lượt đọc</th></tr></thead><tbody>{t.days.toReversed().map((d) => <tr key={d.day}><td>{day(d.day)}</td><td>{vn(d.views)}</td></tr>)}</tbody></table></details></section>
        <section><h2>Từng chương</h2><p className="lead">Chương có tỉ lệ đọc hết thấp hơn hẳn là chỗ độc giả hay bỏ dở.</p>
          <table className="nt2 wide"><thead><tr><th>Chương</th><th>Lượt đọc</th><th>Đọc hết</th></tr></thead><tbody>{t.chapters.map((c) => { const r = finishRate(c); return (
            <tr key={c.id}><td><strong>{c.position}. {c.title}</strong>{!story && live.length > 1 && <small>{c.story}</small>}</td><td>{vn(c.views)}</td><td>{r === null ? "Chưa có" : <><span>{r}%</span><i className="mt" aria-hidden="true"><b style={{ width: `${r}%` }} /></i></>}</td></tr>); })}</tbody></table></section>
      </> : <p className="empty">Đăng chương đầu tiên rồi quay lại đây xem có bao nhiêu người đọc. <Link href="/viet">Về bàn viết</Link></p>}
    </div>
  );
}
