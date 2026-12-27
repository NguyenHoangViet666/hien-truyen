"use client";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { openTopic, removePost, removeTopic, savePost, saveTopic, sendReply, type State } from "@/app/actions";
import { BOARDS, BOARD_KEYS, type Board } from "@/lib/domain/forum";
import { Act } from "./client";
import { Hide, Report } from "./moderate";

/** Ô viết có nút che chỗ tiết lộ nội dung: bôi đen rồi bấm, khỏi phải nhớ ký hiệu. */
function Area({ value, set, label, id, rows = 5, max, focus }: { value: string; set: (v: string) => void; label: string; id?: string; rows?: number; max: number; focus?: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const cover = () => {
    const t = box.current!, a = t.selectionStart, b = t.selectionEnd, pick = value.slice(a, b) || "chỗ cần che";
    set(`${value.slice(0, a)}||${pick}||${value.slice(b)}`);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + 2, a + 2 + pick.length); });
  };
  return (
    <div className="area"><textarea ref={box} id={id} name="body" className="ta" rows={rows} maxLength={max} required autoFocus={focus} aria-label={id ? undefined : label} value={value} onChange={(e) => set(e.target.value)} />
      <p className="hint"><button type="button" onClick={cover}>Che chỗ đang bôi đen</button> để không lộ nội dung truyện cho người chưa đọc tới.</p></div>
  );
}

export function PostForm({ topicId, quoteId, close }: { topicId: number; quoteId?: number; close?: () => void }) {
  const [text, setText] = useState(""), [error, setError] = useState(""), [busy, go] = useTransition(), router = useRouter();
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    go(async () => { const r = await sendReply(topicId, text, quoteId); if (r.error) return setError(r.error); setText(""); setError(""); close?.(); if (r.to) router.push(r.to); });
  };
  return (
    <form className="pf" onSubmit={send}><Area label={close ? "Trả lời của bạn" : "Viết trả lời"} value={text} set={setText} rows={close ? 3 : 4} max={3000} focus={!!close} />
      {error && <p className="err" role="alert">{error}</p>}
      <div className="acts"><button className="b" disabled={busy}>Gửi trả lời</button>{close && <button type="button" className="sb" onClick={close}>Thôi</button>}</div></form>
  );
}

function EditForm({ start, title, max, save, close }: { start: string; title?: string; max: number; save: (v: { title: string; body: string }) => Promise<State>; close: () => void }) {
  const [v, setV] = useState({ title: title ?? "", body: start }), [error, setError] = useState(""), [busy, go] = useTransition();
  return (
    <form className="pf" onSubmit={(e) => { e.preventDefault(); go(async () => { const r = await save(v); if (r.error) setError(r.error); else close(); }); }}>
      {title !== undefined && <input className="ta" aria-label="Tên chủ đề" value={v.title} maxLength={120} required onChange={(e) => setV({ ...v, title: e.target.value })} />}
      <Area label="Sửa nội dung" value={v.body} set={(body) => setV({ ...v, body })} max={max} focus />
      {error && <p className="err" role="alert">{error}</p>}
      <div className="acts"><button className="b" disabled={busy}>Lưu</button><button type="button" className="sb" onClick={close}>Thôi</button></div></form>
  );
}

type Tools = { id: number; own: boolean; staff: boolean; body: string; /** Chủ đề đã đóng hoặc chưa đăng nhập thì không có. */ replyIn?: number; /** Có thì đây là bài mở chủ đề. */ title?: string; canDelete?: boolean };
export function PostTools({ id, own, staff, body, replyIn, title, canDelete = true }: Tools) {
  const [mode, setMode] = useState<"" | "dap" | "sua">("");
  const topic = title !== undefined, close = () => setMode("");
  if (mode === "dap") return <PostForm topicId={replyIn!} quoteId={id} close={close} />;
  if (mode === "sua") return <EditForm start={body} title={title} max={topic ? 5000 : 3000} close={close} save={(v) => (topic ? saveTopic(id, v) : savePost(id, v.body))} />;
  return (
    <div className="ct">{replyIn && !topic && <button type="button" onClick={() => setMode("dap")}>Trả lời</button>}
      {own ? <><button type="button" onClick={() => setMode("sua")}>Sửa</button>{canDelete && <Act className="" ask="Xóa thật" run={() => (topic ? removeTopic(id) : removePost(id))}>Xóa</Act>}</> : <Report kind={topic ? "topic" : "post"} id={id} />}
      {staff && !topic && <Hide kind="post" id={id} className="" />}</div>
  );
}

export function TopicForm({ boards, start, stories }: { boards: Board[]; start: { board: Board; storySlug: string }; stories: { slug: string; title: string }[] }) {
  const [s, act, busy] = useActionState<State, FormData>(openTopic, {});
  const [v, setV] = useState({ title: "", body: "", ...start });
  return (
    <form className="f" action={act} onReset={(e) => e.preventDefault()}>
      <fieldset><legend>Mục</legend><div className="tick">{BOARD_KEYS.filter((b) => boards.includes(b)).map((b) => <label key={b}><input type="radio" name="board" value={b} checked={v.board === b} onChange={() => setV({ ...v, board: b })} />{BOARDS[b].name}</label>)}</div><p className="hint">{BOARDS[v.board].note}</p></fieldset>
      <div><label htmlFor="ten">Tên chủ đề</label><input id="ten" name="title" value={v.title} maxLength={120} required onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
      <div><label htmlFor="noi-dung">Nội dung</label><Area id="noi-dung" label="Nội dung" value={v.body} set={(body) => setV((o) => ({ ...o, body }))} rows={8} max={5000} /></div>
      <div><label htmlFor="truyen">Gắn với truyện (không bắt buộc)</label><select id="truyen" name="storySlug" value={v.storySlug} onChange={(e) => setV({ ...v, storySlug: e.target.value })}><option value="">Không gắn truyện nào</option>{stories.map((x) => <option key={x.slug} value={x.slug}>{x.title}</option>)}</select><p className="hint">Lấy từ tủ của bạn. Gắn rồi thì chủ đề hiện luôn ở trang truyện.</p></div>
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <div><button className="b" disabled={busy}>Mở chủ đề</button></div>
    </form>
  );
}
