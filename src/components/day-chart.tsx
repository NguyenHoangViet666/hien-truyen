"use client";
import { useRef, useState } from "react";
import { ticks } from "@/lib/domain/chart";

const vn = (n: number) => n.toLocaleString("vi-VN");
const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
const long = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("vi-VN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "numeric" });

/** Cột lượt đọc theo ngày. Rê chuột, chạm hoặc bấm phím mũi tên để xem từng ngày. */
export function DayChart({ days, unit = "lượt đọc" }: { days: { day: string; n: number }[]; unit?: string }) {
  const plot = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const n = days.length, marks = ticks(Math.max(...days.map((d) => d.n))), top = marks.at(-1)!;
  const near = (x: number) => { const r = plot.current!.getBoundingClientRect(); setAt(Math.min(n - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * n)))); };
  const key = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? n) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); setAt(Math.min(n - 1, Math.max(0, to)));
  };
  const step = Math.ceil(n / 5), d = at === null ? null : days[at]!, mid = at === null ? 0 : ((at + 0.5) / n) * 100;
  return (
    <div className="dc">
      <div className="y" aria-hidden="true">{marks.map((m) => <span key={m} style={{ bottom: `${(m / top) * 100}%` }}>{vn(m)}</span>)}</div>
      <div className="plot" ref={plot} role="group" aria-label={`Số ${unit} theo ngày, dùng phím mũi tên để xem từng ngày`} tabIndex={0} onKeyDown={key} onBlur={() => setAt(null)} onPointerMove={(e) => near(e.clientX)} onPointerDown={(e) => near(e.clientX)} onPointerLeave={() => setAt(null)}>
        {marks.map((m) => <i key={m} className="ln" style={{ bottom: `${(m / top) * 100}%` }} />)}
        <div className="bars" data-dense={n > 60 ? "" : undefined}>{days.map((x, i) => <span key={x.day} data-on={i === at ? "" : undefined}><b style={{ height: `${(x.n / top) * 100}%` }} /></span>)}</div>
        {d && <p className="tip" role="status" style={{ left: `${mid}%`, transform: `translateX(-${mid}%)` }}><strong>{vn(d.n)} {unit}</strong><span>{long(d.day)}</span></p>}
      </div>
      <div className="x" aria-hidden="true">{days.map((x, i) => (n - 1 - i) % step === 0 && <span key={x.day} style={{ left: `${((i + 0.5) / n) * 100}%` }}>{short(x.day)}</span>)}</div>
    </div>
  );
}
