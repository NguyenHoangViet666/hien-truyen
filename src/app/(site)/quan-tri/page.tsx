import type { Metadata } from "next";
import Link from "next/link";
import { StoryTools, UserTools } from "@/components/admin";
import { Cover } from "@/components/cover";
import { DayChart } from "@/components/day-chart";
import { Nums, Pager, StaffDesk } from "@/components/desk";
import { Face } from "@/components/face";
import { Mute } from "@/components/moderate";
import type { Role } from "@/lib/db/schema";
import { demoOn, isDemoEmail } from "@/lib/demo";
import { finishRate, versus } from "@/lib/domain/chart";
import { LOG } from "@/lib/domain/forum";
import { isStaff, ROLES } from "@/lib/domain/roles";
import { timeLabel } from "@/lib/domain/time";
import { allStories, allUsers, siteStats, type StoryState } from "@/lib/services/admin";
import { logOf, queue } from "@/lib/services/moderation";
import { RANGES, type Range } from "@/lib/services/stats";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Quản trị" };
const vn = (n: number) => n.toLocaleString("vi-VN");
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const STATES: Record<StoryState, string> = { hien: "Đang hiện", an: "Đang ẩn", nhap: "Chưa đăng" };
type Query = { q: string; loc: string; page: number };

async function Overview({ range }: { range: Range }) {
  const [t, waiting, log] = await Promise.all([siteStats(range), queue(), logOf(5)]), now = new Date(), period = `${range} ngày`;
  return <><div className="hd"><h1>Tổng quan</h1><nav className="acts" aria-label="Khoảng thời gian">{RANGES.map((r) => <Link key={r} className="sb" scroll={false} href={r === 30 ? "/quan-tri" : `/quan-tri?ngay=${r}`} aria-current={r === range ? "true" : undefined}>{r} ngày</Link>)}</nav></div>
    {waiting.length > 0 && <p className="todo"><span><b>{waiting.length} bài bị báo cáo</b> đang chờ xử lý.</span><Link className="sb" href="/kiem-duyet">Mở hàng chờ</Link></p>}
    <Nums items={[
      { label: "Lượt đọc", value: vn(t.reads.now), hint: versus(t.reads.now, t.reads.before, period) },
      { label: "Người mới", value: vn(t.joined.now), hint: versus(t.joined.now, t.joined.before, period) },
      { label: "Bài viết và bình luận", value: vn(t.talk.now), hint: versus(t.talk.now, t.talk.before, period) },
      { label: "Truyện đang hiện", value: vn(t.live), hint: `${vn(t.members)} tài khoản` },
    ]} />
    <section><h2>Lượt đọc theo ngày</h2><DayChart key={`d${range}`} days={t.reads.days} /></section>
    <section><h2>Người đăng ký theo ngày</h2><div className="low"><DayChart key={`n${range}`} days={t.joined.days} unit="người mới" /></div>
      <details><summary>Xem dạng bảng</summary><table className="nt2"><thead><tr><th>Ngày</th><th>Lượt đọc</th><th>Người mới</th></tr></thead><tbody>{t.reads.days.map((d, i) => <tr key={d.day}><td>{d.day.split("-").reverse().join("/")}</td><td>{vn(d.n)}</td><td>{vn(t.joined.days[i]!.n)}</td></tr>).toReversed()}</tbody></table></details></section>
    <section><h2>Đọc nhiều nhất</h2>{t.top.length ? <ol className="tb">{t.top.map((s) => <li key={s.id}><Cover title={s.title} scene={s.scene} /><div className="g"><strong><Link href={`/truyen/${s.slug}`}>{s.title}</Link></strong><small>{s.author}</small></div><small>{vn(s.views)} lượt đọc, {finishRate(s) ?? 0}% đọc hết</small></li>)}</ol> : <p className="empty">Chưa có lượt đọc nào trong {period} qua.</p>}</section>
    <section><h2>Việc vừa làm</h2>{log.length ? <ul className="tb lg">{log.map((l) => <li key={l.id}><div className="g"><strong>{LOG[l.action]}</strong><span>{l.label}</span></div><small>{l.name ?? "Tài khoản đã xóa"}<time dateTime={l.createdAt.toISOString()}>{timeLabel(l.createdAt, now)}</time></small></li>)}</ul> : <p className="empty">Chưa có việc nào được ghi lại.</p>}</section></>;
}

function Filter({ muc, q, loc, options, all, hint }: { muc: string; q: string; loc: string; options: Record<string, string>; all: string; hint: string }) {
  const url = (v: string) => `/quan-tri?${new URLSearchParams({ muc, ...(q && { q }), ...(v && { loc: v }) })}`;
  return <div className="tools"><nav className="acts" aria-label="Lọc"><Link className="sb" href={url("")} aria-current={loc ? undefined : "true"}>{all}</Link>{Object.entries(options).map(([k, v]) => <Link key={k} className="sb" href={url(k)} aria-current={k === loc ? "true" : undefined}>{v}</Link>)}</nav>
    <form action="/quan-tri" role="search" key={q}><input type="hidden" name="muc" value={muc} />{loc && <input type="hidden" name="loc" value={loc} />}<input className="ta" name="q" type="search" defaultValue={q} placeholder={hint} aria-label={hint} /><button className="sb">Tìm</button></form></div>;
}
const pageUrl = (muc: string, { q, loc }: Query) => (n: number) => `/quan-tri?${new URLSearchParams({ muc, ...(q && { q }), ...(loc && { loc }), trang: String(n) })}`;

async function Stories(f: Query) {
  const { items, total, pages } = await allStories({ q: f.q, page: f.page, state: Object.hasOwn(STATES, f.loc) ? (f.loc as StoryState) : undefined });
  return <><h1>Truyện</h1><Filter muc="truyen" {...f} options={STATES} all="Mọi truyện" hint="Tìm tên truyện, tác giả" />
    {items.length ? <ul className="tb">{items.map((s) => <li key={s.id}><Cover title={s.title} scene={s.scene} /><div className="g"><strong>{s.chapterCount && !s.hidden ? <Link href={`/truyen/${s.slug}`}>{s.title}</Link> : s.title}</strong><small>{s.author}, {s.chapterCount} chương, {vn(s.views)} lượt đọc</small></div>{s.featured && <span className="bdg on">Đầu trang chủ</span>}{s.hidden && <span className="bdg no">Đang ẩn</span>}{!s.chapterCount && <span className="bdg">Chưa đăng</span>}<StoryTools id={s.id} hidden={s.hidden} featured={s.featured} live={s.chapterCount > 0} /></li>)}</ul> : <p className="empty">Không có truyện nào khớp.</p>}
    <Pager page={f.page} pages={pages} note={`${total} truyện`} url={pageUrl("truyen", f)} /></>;
}
async function Users({ me, ...f }: Query & { me: number }) {
  // Bản trưng bày cho ai cũng vào vai quản trị, nên không được lộ email người đăng ký.
  const demo = demoOn(), now = new Date(), { items, total, pages } = await allUsers({ q: f.q, page: f.page, role: Object.hasOwn(ROLES, f.loc) ? (f.loc as Role) : undefined });
  return <><h1>Người dùng</h1><Filter muc="nguoi-dung" {...f} options={ROLES} all="Mọi vai" hint={demo ? "Tìm tên" : "Tìm tên, email"} />
    {items.length ? <ul className="tb">{items.map((x) => { const muted = !!x.mutedUntil && x.mutedUntil > now; return <li key={x.id}><Face id={x.id} /><div className="g"><strong>{x.name}</strong><small style={{ overflowWrap: "anywhere" }}>{demo && !isDemoEmail(x.email) ? "Email được ẩn ở bản trưng bày" : x.email}, vào từ {timeLabel(x.createdAt, now).toLowerCase()}</small></div><span className="bdg">{ROLES[x.role]}</span>{x.locked && <span className="bdg no">Đang khóa</span>}{muted && <span className="bdg no">Đang ngưng viết</span>}{x.id === me ? <small>Tài khoản của bạn</small> : demo && isDemoEmail(x.email) ? <small>Tài khoản mẫu</small> : <div className="acts"><UserTools id={x.id} role={x.role} locked={x.locked} />{!isStaff(x.role) && muted && <Mute userId={x.id} muted />}</div>}</li>; })}</ul> : <p className="empty">Không có ai khớp.</p>}
    <Pager page={f.page} pages={pages} note={`${total} người`} url={pageUrl("nguoi-dung", f)} /></>;
}

export default async function AdminPage({ searchParams }: PageProps<"/quan-tri">) {
  const u = await requireAdmin(), p = await searchParams, muc = one(p.muc);
  const f = { q: one(p.q).slice(0, 80), loc: one(p.loc), page: Math.min(1000, Math.max(1, Number.parseInt(one(p.trang)) || 1)) };
  return <StaffDesk user={u} here={muc === "truyen" || muc === "nguoi-dung" ? `/quan-tri?muc=${muc}` : "/quan-tri"}>{muc === "truyen" ? <Stories {...f} /> : muc === "nguoi-dung" ? <Users me={u.id} {...f} /> : <Overview range={RANGES.find((r) => String(r) === one(p.ngay)) ?? 30} />}</StaffDesk>;
}
