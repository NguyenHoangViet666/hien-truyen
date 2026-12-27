"use client";
import { useState, useTransition } from "react";
import { dismissReports, hideContent, muteUser, report, showContent, topicStep, type State } from "@/app/actions";
import { BOARDS, BOARD_KEYS, REASONS, REASON_KEYS, type Board, type Reason } from "@/lib/domain/forum";
import type { Kind } from "@/lib/services/moderation";
import { Act } from "./client";

/** Việc cần nêu lý do: bấm một lần thì hiện ô chọn, bấm lần nữa mới làm. */
function ReasonAct({ label, confirm, run, className = "sb", first = "spam" }: { label: string; confirm: string; run: (r: Reason) => Promise<State>; className?: string; first?: Reason }) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<Reason>(first);
  const [msg, setMsg] = useState<State>({});
  const [busy, go] = useTransition();
  if (msg.ok) return <span className="okm" role="status">{msg.ok}</span>;
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>;
  return (
    <span className="why"><select aria-label="Lý do" autoFocus value={why} onChange={(e) => setWhy(e.target.value as Reason)}>{REASON_KEYS.map((r) => <option key={r} value={r}>{REASONS[r]}</option>)}</select>
      <button type="button" className="sb r" disabled={busy} onClick={() => go(async () => setMsg(await run(why)))}>{confirm}</button><button type="button" className="sb" onClick={() => { setOpen(false); setMsg({}); }}>Thôi</button>
      {msg.error && <span className="err" role="alert">{msg.error}</span>}</span>
  );
}
type Target = { kind: Kind; id: number };
export const Report = ({ kind, id }: Target) => <ReasonAct className="" label="Báo cáo" confirm="Gửi báo cáo" run={(r) => report(kind, id, r)} />;
export const Hide = ({ kind, id, first, className = "sb r" }: Target & { first?: Reason; className?: string }) => <ReasonAct className={className} label="Ẩn" confirm="Ẩn thật" first={first} run={(r) => hideContent(kind, id, r)} />;
export const Show = ({ kind, id }: Target) => <Act run={() => showContent(kind, id)}>Hiện lại</Act>;
export const Dismiss = ({ kind, id }: Target) => <Act run={() => dismissReports(kind, id)}>Bỏ qua báo cáo</Act>;
export const Mute = ({ userId, muted }: { userId: number; muted: boolean }) =>
  muted ? <Act key="tra" run={() => muteUser(userId, 0)}>Trả quyền viết</Act> : <Act key="ngung" ask="Ngưng 3 ngày, chắc chắn" run={() => muteUser(userId, 3)}>Ngưng quyền viết 3 ngày</Act>;

export function TopicDesk({ id, pinned, closed, board }: { id: number; pinned: boolean; closed: boolean; board: Board }) {
  const [busy, go] = useTransition();
  return (
    <div className="tdk"><strong>Kiểm duyệt</strong>
      <Act key={`g${pinned}`} run={() => topicStep(id, { pinned: !pinned })}>{pinned ? "Bỏ ghim" : "Ghim lên đầu"}</Act>
      <Act key={`d${closed}`} run={() => topicStep(id, { closed: !closed })}>{closed ? "Mở lại" : "Đóng chủ đề"}</Act>
      <label>Mục <select value={board} disabled={busy} onChange={(e) => go(async () => { await topicStep(id, { board: e.target.value as Board }); })}>{BOARD_KEYS.map((b) => <option key={b} value={b}>{BOARDS[b].name}</option>)}</select></label>
      <Hide kind="topic" id={id} /></div>
  );
}
