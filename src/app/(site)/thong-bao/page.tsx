import type { Metadata } from "next";
import Link from "next/link";
import { MarkSeen } from "@/components/bell";
import { Cover } from "@/components/cover";
import { timeLabel } from "@/lib/domain/time";
import { notificationsOf } from "@/lib/services/notify";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thông báo" };
export default async function Notifications() {
  const u = await requireUser("/thong-bao"), list = await notificationsOf(u.id), now = new Date();
  const fresh = Math.max(0, ...list.filter((n) => !n.seen).map((n) => n.id));
  return (
    <div className="in pg"><h1>Thông báo</h1>
      {fresh > 0 && <MarkSeen upTo={fresh} />}
      {list.length ? <ul className="tb nt">{list.map((n) => (
        <li key={n.id} data-new={n.seen ? undefined : ""}><Link href={`/truyen/${n.slug}/${n.position}${n.commentId ? `#bl-${n.commentId}` : ""}`}>
          <Cover title={n.story} scene={n.scene} />
          <span className="g"><strong>{n.kind === "chapter" ? n.chapter : n.kind === "reply" ? `${n.name} trả lời bạn` : `${n.name} bình luận truyện của bạn`}</strong>
            {n.body && <q>{n.body}</q>}<small>{n.kind === "chapter" ? "Chương mới, " : ""}{n.story}, chương {n.position}</small></span>
          {!n.seen && <span className="bdg no">Mới</span>}<time dateTime={n.createdAt.toISOString()}>{timeLabel(n.createdAt, now)}</time>
        </Link></li>
      ))}</ul> : <p className="empty">Chưa có thông báo nào. Cất truyện vào tủ, có chương mới là báo ở đây. <Link href="/kho">Xem kho truyện</Link></p>}
    </div>
  );
}
