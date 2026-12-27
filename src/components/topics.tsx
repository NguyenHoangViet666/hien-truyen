import Link from "next/link";
import { BOARDS, topicUrl } from "@/lib/domain/forum";
import { timeLabel } from "@/lib/domain/time";
import type { TopicRow } from "@/lib/services/forum";
import { Cover } from "./cover";
import { Face } from "./face";

/** Danh sách chủ đề, dùng ở diễn đàn, trang chủ, trang truyện và trang giới thiệu. */
export const TopicList = ({ items, now = new Date(), cover = true }: { items: TopicRow[]; now?: Date; cover?: boolean }) => (
  <ul className="tl">{items.map((t) => (
    <li key={t.id}><Face id={t.userId} />
      <div className="g"><strong><Link href={topicUrl(t)}>{t.title}</Link></strong><small>{t.name}, {BOARDS[t.board].name}</small>{(t.pinned || t.closed) && <span className="bs">{t.pinned && <span className="bdg pin">Ghim</span>}{t.closed && <span className="bdg">Đã đóng</span>}</span>}</div>
      {cover && t.story && t.scene && <Link href={`/truyen/${t.slug}`} className="tc" aria-label={`Truyện ${t.story}`}><Cover title={t.story} scene={t.scene} /></Link>}
      <div className="n"><b>{t.replyCount}</b> trả lời<time dateTime={t.lastPostAt.toISOString()}>{timeLabel(t.lastPostAt, now)}</time></div></li>
  ))}</ul>
);
