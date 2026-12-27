import type { Metadata } from "next";
import Link from "next/link";
import { Nums, StaffDesk } from "@/components/desk";
import { Face } from "@/components/face";
import { Dismiss, Hide, Mute, Show } from "@/components/moderate";
import { Prose } from "@/components/prose";
import { LOG, REASONS } from "@/lib/domain/forum";
import { excerpt } from "@/lib/domain/text";
import { dateTimeLabel, timeLabel } from "@/lib/domain/time";
import { handledSince, hiddenItems, KIND_NAME, logOf, mutedUsers, queue } from "@/lib/services/moderation";
import { requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Kiểm duyệt" };
const DAY = 86_400_000;

async function Waiting({ me }: { me: number }) {
  const now = new Date(), [list, done, muted] = await Promise.all([queue(), handledSince(new Date(now.getTime() - 7 * DAY)), mutedUsers()]);
  const oldest = list.length ? Math.min(...list.map((i) => i.first.getTime())) : 0;
  return <><h1>Chờ xử lý</h1>
    <Nums items={[{ label: "Đang chờ", value: String(list.length), hint: "Bài bị báo cáo" }, { label: "Chờ lâu nhất", value: oldest ? timeLabel(new Date(oldest), now).replace(/ hôm nay$/, "") : "Không có", hint: oldest ? "Từ báo cáo đầu tiên" : "Hàng chờ đang trống" }, { label: "Đã xử lý", value: String(done), hint: "Trong 7 ngày qua" }, { label: "Đang ngưng viết", value: String(muted.length), hint: "Người" }]} />
    {list.length ? list.map((i) => (
      <article className="qc" key={`${i.kind}${i.id}`}>
        <header><Face id={i.userId} /><div className="g"><b>{i.name}</b><small>{KIND_NAME[i.kind]} ở <Link href={i.url}>{i.where}</Link>, {timeLabel(i.createdAt, now)}</small></div><span className="bdg no">{i.count} người báo cáo</span></header>
        {i.title && <h2>{i.title}</h2>}<Prose text={i.body} />
        <p className="ws">{i.reasons.map((r) => <span className="bdg" key={r}>{REASONS[r]}</span>)}</p>
        <div className="acts"><Hide kind={i.kind} id={i.id} first={i.reasons[0]} /><Dismiss kind={i.kind} id={i.id} />{i.userId !== me && !i.staff && <Mute userId={i.userId} muted={i.muted} />}</div>
      </article>)) : <p className="empty">Không có gì chờ xử lý. Pha trà được rồi.</p>}
    {muted.length > 0 && <section><h2>Đang tạm ngưng viết</h2><ul className="tb">{muted.map((m) => <li key={m.id}><Face id={m.id} /><div className="g"><strong>{m.name}</strong><small>Tới {dateTimeLabel(m.until!)}</small></div><Mute userId={m.id} muted /></li>)}</ul></section>}</>;
}
async function Hidden() {
  const list = await hiddenItems(), now = new Date();
  return <><h1>Đã ẩn</h1><p className="lead">Ẩn nhầm thì hiện lại, lời nhắn gửi người viết cũng được rút về.</p>
    {list.length ? <ul className="tb">{list.map((i) => <li key={`${i.kind}${i.id}`}><Face id={i.userId} /><div className="g"><strong>{i.title ?? excerpt(i.body, 110)}</strong><small>{KIND_NAME[i.kind]} của {i.name}, {i.where}, {timeLabel(i.createdAt, now)}</small></div><Show kind={i.kind} id={i.id} /></li>)}</ul> : <p className="empty">Chưa ẩn bài nào.</p>}</>;
}
async function Log() {
  const list = await logOf(100), now = new Date();
  return <><h1>Nhật ký</h1><p className="lead">Ai làm gì, lúc nào, vì sao. Web không có nút nào để xóa nhật ký.</p>
    {list.length ? <ul className="tb lg">{list.map((l) => <li key={l.id}><div className="g"><strong>{LOG[l.action]}</strong><span>{l.label}</span>{l.note && <small>{l.note}</small>}</div><small>{l.name ?? "Tài khoản đã xóa"}<time dateTime={l.createdAt.toISOString()}>{timeLabel(l.createdAt, now)}</time></small></li>)}</ul> : <p className="empty">Chưa có việc nào được ghi lại.</p>}</>;
}

export default async function Moderation({ searchParams }: PageProps<"/kiem-duyet">) {
  const u = await requireStaff(), { muc } = await searchParams;
  return <StaffDesk user={u} here={muc === "da-an" || muc === "nhat-ky" ? `/kiem-duyet?muc=${muc}` : "/kiem-duyet"}>{muc === "da-an" ? <Hidden /> : muc === "nhat-ky" ? <Log /> : <Waiting me={u.id} />}</StaffDesk>;
}
