import type { Metadata } from "next";
import Link from "next/link";
import { ReportTools, StoryTools, UserTools } from "@/components/admin";
import { demoOn, isDemoEmail } from "@/lib/demo";
import { allStories, allUsers, openReports } from "@/lib/services/admin";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Quản trị" };
const TABS = { truyen: "Truyện", "binh-luan": "Bình luận bị báo cáo", "nguoi-dung": "Người dùng" };
const ROLE = { reader: "Độc giả", author: "Tác giả", admin: "Quản trị" };

async function Stories() {
  return <ul className="tb">{(await allStories()).map((s) => <li key={s.id}><div className="g"><strong>{s.chapterCount && !s.hidden ? <Link href={`/truyen/${s.slug}`}>{s.title}</Link> : s.title}</strong><small>{s.author}, {s.chapterCount} chương, {s.views.toLocaleString("vi-VN")} lượt đọc</small></div>{s.featured && <span className="bdg on">Đầu trang chủ</span>}{s.hidden && <span className="bdg no">Đang ẩn</span>}{!s.chapterCount && <span className="bdg">Chưa đăng</span>}<StoryTools id={s.id} hidden={s.hidden} featured={s.featured} live={s.chapterCount > 0} /></li>)}</ul>;
}
async function Reports() {
  const rows = await openReports();
  if (!rows.length) return <p className="empty">Không có bình luận nào đang chờ xử lý.</p>;
  return <ul className="tb">{rows.map((c) => <li key={c.id}><div className="g"><strong>{c.name}</strong><p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{c.body}</p><small>{c.count} người báo cáo, <Link href={`/truyen/${c.slug}/${c.position}`}>{c.story}, chương {c.position}</Link></small></div><ReportTools id={c.id} /></li>)}</ul>;
}
async function Users({ me }: { me: number }) {
  // Bản trưng bày cho ai cũng vào vai quản trị, nên không được lộ email người đăng ký.
  const hide = demoOn();
  return <ul className="tb">{(await allUsers()).map((x) => <li key={x.id}><div className="g"><strong>{x.name}</strong><small style={{ overflowWrap: "anywhere" }}>{hide && !isDemoEmail(x.email) ? "Email được ẩn ở bản trưng bày" : x.email}</small></div><span className="bdg">{ROLE[x.role]}</span>{x.locked && <span className="bdg no">Đang khóa</span>}{x.id === me ? <small>Tài khoản của bạn</small> : hide && isDemoEmail(x.email) ? <small>Tài khoản mẫu</small> : <UserTools id={x.id} role={x.role} locked={x.locked} />}</li>)}</ul>;
}

export default async function AdminPage({ searchParams }: PageProps<"/quan-tri">) {
  const u = await requireAdmin(), { muc } = await searchParams;
  const tab = typeof muc === "string" && Object.hasOwn(TABS, muc) ? muc : "truyen";
  return (
    <div className="in pg"><h1 style={{ marginBottom: 20 }}>Quản trị</h1>
      <nav className="acts" aria-label="Mục quản trị" style={{ marginBottom: 20 }}>{Object.entries(TABS).map(([k, v]) => <Link key={k} className="sb" href={k === "truyen" ? "/quan-tri" : `/quan-tri?muc=${k}`} aria-current={k === tab ? "page" : undefined}>{v}</Link>)}</nav>
      {tab === "truyen" ? <Stories /> : tab === "binh-luan" ? <Reports /> : <Users me={u.id} />}
    </div>
  );
}
