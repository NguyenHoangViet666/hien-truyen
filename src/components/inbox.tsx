import Link from "next/link";
import { timeLabel } from "@/lib/domain/time";
import type { inbox } from "@/lib/services/studio";
import { CommentTools } from "./client";
import { Face } from "./face";
import { Prose } from "./prose";

type Row = Awaited<ReturnType<typeof inbox>>["items"][number];
/** Bình luận của độc giả gom từ mọi truyện, trả lời ngay tại chỗ. */
export const Inbox = ({ items, now = new Date() }: { items: Row[]; now?: Date }) => (
  <div className="ib">{items.map((c) => (
    <article key={c.id} data-chapter={c.chapterId}><header><Face id={c.userId} /><div className="g"><b>{c.name}</b><small><Link href={`/truyen/${c.slug}/${c.position}#bl-${c.id}`}>{c.story}, chương {c.position}</Link>, {timeLabel(c.createdAt, now).toLowerCase()}</small></div></header>
      <Prose text={c.body} /><CommentTools id={c.id} own={false} replyTo="" /></article>
  ))}</div>
);
