"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { chapterStep, removeStory, saveChapter, saveStory, type State } from "@/app/actions";
import { GENRES, GENRE_KEYS, SCENES, SCENE_KEYS, type Genre, type Scene } from "@/lib/domain/catalog";
import { countWords, paragraphs } from "@/lib/domain/text";
import { Act } from "./client";
import { Cover } from "./cover";

type StoryValue = { title: string; summary: string; schedule: string; scene: Scene; finished: boolean; genres: Genre[] };
const BLANK: StoryValue = { title: "", summary: "", schedule: "", scene: "ga", finished: false, genres: [] };

export function StoryForm({ id = null, value = BLANK }: { id?: number | null; value?: StoryValue }) {
  const [v, setV] = useState(value);
  const [msg, setMsg] = useState<State>({});
  const [busy, go] = useTransition();
  const set = (c: Partial<StoryValue>) => { setV((o) => ({ ...o, ...c })); setMsg({}); };
  return (
    <form className="f" style={{ maxWidth: 760 }} onSubmit={(e) => { e.preventDefault(); go(async () => setMsg(await saveStory(id, v))); }}>
      <div><label htmlFor="ten">Tên truyện</label><input id="ten" value={v.title} maxLength={80} required onChange={(e) => set({ title: e.target.value })} /></div>
      <div><label htmlFor="gioi-thieu">Giới thiệu</label><textarea id="gioi-thieu" rows={4} value={v.summary} maxLength={600} required onChange={(e) => set({ summary: e.target.value })} /><p className="hint">{v.summary.length} trên 600 ký tự</p></div>
      <fieldset><legend>Thể loại, chọn một đến ba</legend><div className="tick">{GENRE_KEYS.map((g) => { const on = v.genres.includes(g); return <label key={g}><input type="checkbox" checked={on} disabled={!on && v.genres.length >= 3} onChange={() => set({ genres: on ? v.genres.filter((x) => x !== g) : [...v.genres, g] })} />{GENRES[g]}</label>; })}</div></fieldset>
      <fieldset><legend>Bìa truyện</legend><div className="scenes">{SCENE_KEYS.map((s) => <label key={s}><input type="radio" name="bia" aria-label={SCENES[s].name} checked={v.scene === s} onChange={() => set({ scene: s })} /><Cover title={v.title} scene={s} /></label>)}</div></fieldset>
      <div><label htmlFor="lich">Lịch đăng (không bắt buộc)</label><input id="lich" value={v.schedule} maxLength={60} placeholder="mỗi thứ sáu" onChange={(e) => set({ schedule: e.target.value })} /></div>
      <div className="tick"><label><input type="checkbox" checked={v.finished} onChange={(e) => set({ finished: e.target.checked })} />Truyện đã hoàn thành</label></div>
      {msg.error && <p className="err" role="alert">{msg.error}</p>}
      <div className="acts" style={{ alignItems: "center" }}><button className="b" disabled={busy}>{id ? "Lưu thông tin" : "Tạo truyện"}</button>{msg.ok && <span className="okm" role="status">{msg.ok}</span>}</div>
    </form>
  );
}

type Row = { id: number; position: number; title: string; status: "draft" | "published"; words: number };
export function ChapterRows({ storyId, rows }: { storyId: number; rows: Row[] }) {
  const last = rows.filter((r) => r.status === "published").length;
  return (
    <ol className="tb">{rows.map((c, i) => {
      const draft = c.status === "draft";
      return (
        <li key={c.id}>
          <div className="g"><strong><Link href={`/viet/${storyId}/${c.id}`}>{c.position}. {c.title}</Link></strong><small>{c.words ? `${c.words.toLocaleString("vi-VN")} từ` : "Chưa có chữ"}</small></div>
          <span className={draft ? "bdg" : "bdg on"}>{draft ? "Bản nháp" : "Đã đăng"}</span>
          <div className="acts">
            {draft && <><Act disabled={rows[i - 1]?.status !== "draft"} run={() => chapterStep(c.id, "len")}>Lên</Act><Act disabled={!rows[i + 1]} run={() => chapterStep(c.id, "xuong")}>Xuống</Act></>}
            {draft && c.position === last + 1 && c.words > 0 && <Act run={() => chapterStep(c.id, "dang")}>Đăng</Act>}
            {!draft && c.position === last && <Act ask="Gỡ thật" run={() => chapterStep(c.id, "go")}>Gỡ xuống</Act>}
            {draft && <Act className="sb r" ask="Xóa thật" run={() => chapterStep(c.id, "xoa")}>Xóa</Act>}
          </div>
        </li>
      );
    })}</ol>
  );
}
export const DeleteStory = ({ id }: { id: number }) => <Act className="sb r" ask="Xóa hẳn truyện này" run={() => removeStory(id)}>Xóa truyện</Act>;

type EditorProps = { chapter: { id: number; title: string; body: string; rev: number; status: "draft" | "published" }; canPublish: boolean; publicUrl: string };
/** Bản nháp tự lưu sau khi ngừng gõ. Chương đã đăng chỉ đổi khi bấm nút, để độc giả không thấy câu viết dở. */
export function Editor({ chapter, canPublish, publicUrl }: EditorProps) {
  const [v, setV] = useState({ title: chapter.title, body: chapter.body });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, go] = useTransition();
  const s = useRef({ rev: chapter.rev, dirty: false, stopped: false, timer: 0, running: null as Promise<boolean> | null, value: v });
  const live = chapter.status === "published";

  /** Mỗi lúc chỉ một lần lưu chạy. Gõ thêm trong lúc đó thì lưu tiếp ngay sau. */
  const flush = useCallback((): Promise<boolean> => {
    const c = s.current;
    clearTimeout(c.timer);
    c.running ??= (async () => {
      try {
        while (c.dirty) {
          c.dirty = false; setNote("Đang lưu");
          const r = await saveChapter(chapter.id, { ...c.value, rev: c.rev }).catch(() => ({ rev: undefined, error: "Chưa lưu được, kiểm tra mạng rồi bấm lưu lại" }));
          if (r.rev === undefined) { c.dirty = true; c.stopped = true; setNote("Chưa lưu"); setError(r.error ?? "Chưa lưu được"); return false; }
          c.rev = r.rev; c.stopped = false; setError("");
        }
        setNote("Đã lưu"); return true;
      } finally { c.running = null; }
    })();
    return c.running;
  }, [chapter.id]);

  useEffect(() => {
    const c = s.current;
    const warn = (e: BeforeUnloadEvent) => { if (c.dirty || c.running) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => { removeEventListener("beforeunload", warn); if (!live && c.dirty && !c.stopped) void flush(); };
  }, [flush, live]);

  const edit = (n: Partial<typeof v>) => {
    const c = s.current;
    c.value = { ...c.value, ...n }; c.dirty = true; setV(c.value); setNote("Chưa lưu");
    clearTimeout(c.timer);
    if (!live && !c.stopped) c.timer = window.setTimeout(flush, 1200);
  };
  const publish = () => go(async () => { if (await flush()) { const r = await chapterStep(chapter.id, "dang"); if (r.error) setError(r.error); } });

  return (
    <div className="ed">
      <div className="st"><span role="status">{note || (live ? "Đang hiện công khai" : "Bản nháp, chỉ bạn thấy")}, {countWords(v.body).toLocaleString("vi-VN")} từ</span>
        <div className="acts">
          <button type="button" className="sb" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? "Viết tiếp" : "Xem thử"}</button>
          <button type="button" className={live ? "b" : "sb"} disabled={busy} onClick={() => go(async () => { await flush(); })}>{live ? "Cập nhật chương" : "Lưu ngay"}</button>
          {live ? <Link className="sb" href={publicUrl}>Xem trên web</Link> : canPublish && <button type="button" className="b" disabled={busy} onClick={publish}>Đăng chương</button>}
        </div></div>
      {error && <p className="err" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {preview ? <article className="pv"><h1 style={{ marginBottom: 24 }}>{v.title}</h1>{paragraphs(v.body).map((p, i) => <p key={i}>{p}</p>)}</article>
        : <><input className="ti" aria-label="Tên chương" value={v.title} maxLength={120} onChange={(e) => edit({ title: e.target.value })} />
          <textarea className="ta bo" aria-label="Nội dung chương" placeholder="Mỗi lần xuống dòng là một đoạn." value={v.body} maxLength={200_000} onChange={(e) => edit({ body: e.target.value })} /></>}
    </div>
  );
}
