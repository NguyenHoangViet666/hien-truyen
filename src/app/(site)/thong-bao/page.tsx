import type { Metadata } from "next";
import Link from "next/link";
import { MarkSeen } from "@/components/bell";
import { Cover } from "@/components/cover";
import { Face } from "@/components/face";
import { postUrl } from "@/lib/domain/forum";
import { excerpt } from "@/lib/domain/text";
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
      {list.length ? <ul className="tb nt">{list.map((n) => {
        const forum = n.topicId !== null && n.topic !== null, chapter = n.slug !== null && n.story !== null && n.scene !== null;
        const inside = <>{chapter ? <Cover title={n.story!} scene={n.scene!} /> : forum && n.from ? <Face id={n.from} /> : <span className="nb" aria-hidden="true" />}
          <span className="g"><strong>{n.kind === "chapter" ? n.chapter : n.kind === "notice" ? "Lời nhắn từ ban quản trị" : n.kind === "reply" ? `${n.name} trả lời bạn` : n.kind === "topic" ? `${n.name} trả lời chủ đề của bạn` : `${n.name} bình luận truyện của bạn`}</strong>
            {n.note && <span>{n.note}</span>}{n.body && <q>{excerpt(n.body, 200)}</q>}{chapter ? <small>{n.kind === "chapter" ? "Chương mới, " : ""}{n.story}, chương {n.position}</small> : forum && <small>Diễn đàn, {n.topic}</small>}</span>
          {!n.seen && <span className="bdg no">Mới</span>}<time dateTime={n.createdAt.toISOString()}>{timeLabel(n.createdAt, now)}</time></>;
        const href = chapter ? `/truyen/${n.slug}/${n.position}${n.commentId ? `#bl-${n.commentId}` : ""}` : forum ? postUrl({ id: n.topicId!, title: n.topic! }, { id: n.postId!, nth: n.nth }) : "";
        return <li key={n.id} data-new={n.seen ? undefined : ""}>{href ? <Link href={href}>{inside}</Link> : <div className="na">{inside}</div>}</li>;
      })}</ul> : <p className="empty">Chưa có thông báo nào. Cất truyện vào tủ, có chương mới là báo ở đây. <Link href="/kho">Xem kho truyện</Link></p>}
    </div>
  );
}
