"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DONE, type ReaderPrefs } from "@/lib/domain/reader";

type Props = { chapterId: number; title: string; home: string; prev: string | null; next: string | null; signedIn: boolean; start: number; prefs: ReaderPrefs; children: React.ReactNode; after: React.ReactNode };
const send = (data: object) => void fetch("/api/doc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), keepalive: true }).catch(() => {});
const remember = (p: ReaderPrefs) => { document.cookie = `hien_doc=${encodeURIComponent(JSON.stringify(p))};path=/;max-age=31536000;samesite=lax`; };
const GROUNDS = [["giay", "Giấy", "#fff", "#2b1424"], ["nang", "Nắng", "#ffe2a0", "#3a1730"], ["bien", "Biển", "#cfe7e4", "#12373b"], ["dem", "Đêm", "#1b0d18", "#e2cfd4"]] as const;

export function Reader({ chapterId, title, home, prev, next, signedIn, start, prefs, children, after }: Props) {
  const router = useRouter();
  const [p, setP] = useState(prefs);
  const [open, setOpen] = useState(false);
  const art = useRef<HTMLElement>(null), track = useRef<HTMLDivElement>(null), train = useRef<HTMLImageElement>(null), aa = useRef<HTMLButtonElement>(null);

  /** Phần trăm chữ đã cuộn qua, 100 khi dòng cuối của chương đã hiện ra. */
  const percent = useCallback(() => {
    const a = art.current!, end = a.offsetTop + a.offsetHeight - innerHeight;
    return end <= 0 ? 100 : Math.min(100, Math.max(0, (scrollY / end) * 100));
  }, []);
  const draw = useCallback(() => {
    const v = percent(), t = track.current!;
    train.current!.style.transform = `translateX(${(v / 100) * (t.clientWidth - 76)}px)`;
    t.setAttribute("aria-valuenow", String(Math.round(v)));
    return v;
  }, [percent]);

  useEffect(() => {
    const a = art.current!;
    // Vào từ thông báo thì trình duyệt đã đưa tới đúng bình luận, đừng kéo đi chỗ khác.
    if (!location.hash && start > 3 && start < DONE) scrollTo(0, (start / 100) * (a.offsetTop + a.offsetHeight - innerHeight));
    const once = (viec: "mo" | "xong") => { try { const k = `hien.${viec}.${chapterId}`; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, "1"); send({ viec, chapterId }); } } catch { /* trình duyệt chặn lưu trữ thì thôi, không đếm */ } };
    once("mo");
    let timer = 0, sent = -1;
    const save = () => { clearTimeout(timer); const v = Math.round(percent()); if (signedIn && v !== sent) { sent = v; send({ viec: "cho-doc", chapterId, percent: v }); } if (v >= DONE) once("xong"); };
    const move = () => { draw(); clearTimeout(timer); timer = window.setTimeout(save, 900); };
    const leave = () => { if (document.visibilityState === "hidden") save(); };
    move();
    addEventListener("scroll", move, { passive: true }); addEventListener("resize", draw); document.addEventListener("visibilitychange", leave);
    return () => { clearTimeout(timer); removeEventListener("scroll", move); removeEventListener("resize", draw); document.removeEventListener("visibilitychange", leave); };
  }, [chapterId, signedIn, start, draw, percent]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("input,textarea,.set")) return;
      if (e.key === "ArrowLeft" && prev) router.push(prev);
      if (e.key === "ArrowRight" && next) router.push(next);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [prev, next, router]);

  const change = (v: Partial<ReaderPrefs>) => {
    const n = { ...p, ...v };
    setP(n);
    remember(n);
    requestAnimationFrame(draw);
  };
  const opt = <K extends keyof ReaderPrefs>(k: K, v: ReaderPrefs[K], label: string, style?: React.CSSProperties) => <button key={label} type="button" aria-pressed={p[k] === v} style={style} onClick={() => change({ [k]: v })}>{label}</button>;

  return (
    <div className="rd" data-n={p.n || undefined} style={{ "--fs": `${p.fs}px`, "--lh": p.lh, "--ff": p.ff === "co" ? "var(--read)" : "var(--ui)" } as React.CSSProperties} onClick={(e) => { if (open && !(e.target as HTMLElement).closest(".set,.aa")) setOpen(false); }}>
      <div className="bar"><div className="in"><Link href={home}><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M14 3L6 11l8 8" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{title}</span></Link><button ref={aa} type="button" className="aa" aria-expanded={open} aria-controls="set" aria-label="Chỉnh chữ và nền" onClick={() => setOpen(!open)}>Aa</button></div>
        <div className="track" ref={track} role="progressbar" aria-label="Đã đọc" aria-valuemin={0} aria-valuemax={100}><img ref={train} src="/art/tau-nho.svg" alt="" width="330" height="96" /></div>
        <div className="set" id="set" hidden={!open}>
          <fieldset><legend>Cỡ chữ</legend><button type="button" aria-label="Nhỏ hơn" onClick={() => change({ fs: Math.max(15, p.fs - 1) })}>−</button><output>{p.fs}</output><button type="button" aria-label="Lớn hơn" onClick={() => change({ fs: Math.min(28, p.fs + 1) })}>+</button></fieldset>
          <fieldset><legend>Kiểu chữ</legend>{opt("ff", "co", "Có chân", { fontFamily: "var(--read)" })}{opt("ff", "khong", "Không chân")}</fieldset>
          <fieldset><legend>Giãn dòng</legend>{opt("lh", 1.6, "Sát")}{opt("lh", 1.8, "Vừa")}{opt("lh", 2.05, "Thoáng")}</fieldset>
          <fieldset><legend>Nền</legend>{GROUNDS.map(([v, l, background, color]) => opt("n", v, l, { background, color }))}</fieldset>
        </div></div>
      <main><article ref={art}>{children}</article>{after}</main>
    </div>
  );
}
