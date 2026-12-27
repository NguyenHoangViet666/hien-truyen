"use client";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import type { State } from "@/app/actions";
import { addChapter, commentStep, demoSignIn, sendComment, setShelf, signIn, signUp } from "@/app/actions";

/** Nút gọi một thao tác, hiện lỗi ngay cạnh nút. ask: hỏi lại trước khi làm việc khó hoàn tác. */
export function Act({ run, children, className = "sb", ask, disabled }: { run: () => Promise<State>; children: React.ReactNode; className?: string; ask?: string; disabled?: boolean }) {
  const [busy, go] = useTransition();
  const [msg, setMsg] = useState<State>({});
  const [sure, setSure] = useState(false);
  const act = () => go(async () => { const r = await run(); setMsg(r); setSure(false); });
  if (msg.ok) return <span className="okm" role="status">{msg.ok}</span>;
  return (
    <>
      {ask && sure ? <><button type="button" className={className} disabled={busy} onClick={act}>{ask}</button><button type="button" className="sb" onClick={() => setSure(false)}>Thôi</button></>
        : <button type="button" className={className} disabled={busy || disabled} onClick={ask ? () => setSure(true) : act}>{children}</button>}
      {msg.error && <span className="err" role="alert">{msg.error}</span>}
    </>
  );
}

export function ShelfButton({ storyId, on, back }: { storyId: number; on: boolean | null; back: string }) {
  if (on === null) return <Link className="b w" href={`/dang-nhap?tiep=${encodeURIComponent(back)}`}>Cất vào tủ</Link>;
  return <Act className="b w" run={() => setShelf(storyId, !on)}>{on ? "Bỏ khỏi tủ" : "Cất vào tủ"}</Act>;
}

export function AuthForm({ mode, next }: { mode: "in" | "up"; next: string }) {
  const [s, act, busy] = useActionState<State, FormData>(mode === "in" ? signIn : signUp, {});
  return (
    <form className="f" action={act}>
      <input type="hidden" name="tiep" value={next} />
      {mode === "up" && <div><label htmlFor="name">Tên hiển thị</label><input id="name" name="name" autoComplete="nickname" maxLength={60} required defaultValue={s.values?.name} /></div>}
      <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} /></div>
      <div><label htmlFor="password">Mật khẩu</label><input id="password" name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={mode === "up" ? 8 : undefined} required />{mode === "up" && <p className="hint">Ít nhất 8 ký tự.</p>}</div>
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <div><button className="b" disabled={busy}>{mode === "in" ? "Đăng nhập" : "Tạo tài khoản"}</button></div>
    </form>
  );
}

export function DemoBox({ roles, next }: { roles: { key: string; label: string }[]; next: string }) {
  return (
    <aside className="demo"><h2>Chỉ muốn xem thử?</h2><p>Vào bằng tài khoản mẫu, không cần đăng ký.</p>
      <form action={demoSignIn}><input type="hidden" name="tiep" value={next} />{roles.map((r) => <button key={r.key} className="b w" name="vai" value={r.key}>{r.label}</button>)}</form>
      <img src="/art/ban-viet.svg" alt="" width="560" height="330" /></aside>
  );
}

export function CommentForm({ chapterId }: { chapterId: number }) {
  const [s, act, busy] = useActionState<State, FormData>(sendComment, {});
  return (
    <form className="w" action={act}><input type="hidden" name="chapterId" value={chapterId} />
      <textarea className="ta" name="body" rows={3} maxLength={1000} required aria-label="Bình luận của bạn" placeholder="Bạn thấy chương này thế nào?" defaultValue={s.values?.body} key={s.error ? "loi" : "moi"} />
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <button className="b" disabled={busy}>Gửi bình luận</button></form>
  );
}

function ReplyForm({ to, prefill, close }: { to: number; prefill: string; close: () => void }) {
  const [text, setText] = useState(prefill);
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("chapterId", e.currentTarget.closest<HTMLElement>("[data-chapter]")!.dataset.chapter!); fd.set("replyTo", String(to));
    go(async () => { const r = await sendComment({}, fd); if (r.error) setError(r.error); else close(); });
  };
  return (
    <form className="w re" onSubmit={send}><textarea className="ta" name="body" rows={2} maxLength={1000} required autoFocus aria-label="Trả lời của bạn" value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.setSelectionRange(text.length, text.length)} />
      {error && <p className="err" role="alert">{error}</p>}
      <div className="acts"><button className="b" disabled={busy}>Gửi trả lời</button><button type="button" className="sb" onClick={close}>Thôi</button></div></form>
  );
}
/** replyTo: chữ điền sẵn khi trả lời, để undefined thì không có nút trả lời. */
export function CommentTools({ id, own, replyTo, hasReplies }: { id: number; own: boolean; replyTo?: string; hasReplies?: boolean }) {
  const [open, setOpen] = useState(false);
  if (open) return <ReplyForm to={id} prefill={replyTo ?? ""} close={() => setOpen(false)} />;
  return (
    <div className="ct">{replyTo !== undefined && <button type="button" onClick={() => setOpen(true)}>Trả lời</button>}
      {own ? <Act className="" ask={hasReplies ? "Xóa cả các trả lời" : "Xóa thật"} run={() => commentStep(id, "xoa")}>Xóa</Act> : <Act className="" run={() => commentStep(id, "bao-cao")}>Báo cáo</Act>}</div>
  );
}

export function NewChapter({ storyId }: { storyId: number }) {
  const [s, act, busy] = useActionState<State, FormData>(addChapter.bind(null, storyId), {});
  return <form className="f" action={act} style={{ marginTop: 22 }}><div><label htmlFor="ten-chuong">Tên chương mới</label><input id="ten-chuong" name="title" maxLength={120} required /></div>{s.error && <p className="err" role="alert">{s.error}</p>}<div><button className="b" disabled={busy}>Thêm chương</button></div></form>;
}
