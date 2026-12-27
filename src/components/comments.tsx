import { timeLabel } from "@/lib/domain/time";
import { CommentTools } from "./client";

type Row = { id: number; body: string; createdAt: Date; userId: number; name: string; position: number };
export function CommentList({ rows, me, showChapter }: { rows: Row[]; me?: number; showChapter?: boolean }) {
  const now = new Date();
  return rows.map((c) => (
    <article className="c1" key={c.id} style={{ maxWidth: "none", margin: 0, paddingInline: 0 }}><b>{c.name}</b> <span>{showChapter ? `chương ${c.position}, ` : ""}{timeLabel(c.createdAt, now)}</span><p>{c.body}</p>{me && <CommentTools id={c.id} own={c.userId === me} />}</article>
  ));
}
