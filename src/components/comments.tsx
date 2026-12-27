import { timeLabel } from "@/lib/domain/time";
import type { CommentRow } from "@/lib/services/catalog";
import { CommentTools } from "./client";
import { Prose } from "./prose";

type Props = { rows: CommentRow[]; authorId: number; me?: number; /** Có replies thì hiện cả cuộc trò chuyện và nút trả lời. */ replies?: Map<number, CommentRow[]>; showChapter?: boolean };
export function CommentList({ rows, replies, authorId, me, showChapter }: Props) {
  const now = new Date();
  const one = (c: CommentRow, kids: CommentRow[] = []) => (
    <article className="c1" key={c.id} id={`bl-${c.id}`}>
      <b>{c.name}</b> {c.userId === authorId && <em>Tác giả</em>} <span>{showChapter ? `chương ${c.position}, ` : ""}{timeLabel(c.createdAt, now)}</span><Prose text={c.body} />
      {me && <CommentTools id={c.id} own={c.userId === me} replyTo={replies && (c.parentId && c.userId !== me ? `@${c.name} ` : "")} hasReplies={kids.length > 0} />}
      {kids.length > 0 && <div className="kids">{kids.map((k) => one(k))}</div>}
    </article>
  );
  return rows.map((c) => one(c, replies?.get(c.id)));
}
