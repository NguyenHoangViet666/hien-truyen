"use client";
import { useState } from "react";
import { SCENES, SCENE_KEYS, type Scene } from "@/lib/domain/catalog";
import { Cover } from "./cover";

/** Hai món cho khách nghịch thử ở trang giới thiệu, dùng đúng thành phần của trang thật. */
export function CoverMaker() {
  const [title, setTitle] = useState("Con mèo gác cổng trời"), [scene, setScene] = useState<Scene>("sao");
  return (
    <div className="cm2"><Cover title={title} scene={scene} />
      <div className="f"><div><label htmlFor="thu-ten">Gõ tên truyện của bạn</label><input id="thu-ten" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></div>
        <fieldset><legend>Chọn tranh</legend><div className="sw">{SCENE_KEYS.map((s) => <label key={s} title={SCENES[s].name}><input type="radio" name="thu-bia" aria-label={SCENES[s].name} checked={s === scene} onChange={() => setScene(s)} /><img src={`/art/${s}.svg`} alt="" width="300" height="420" /></label>)}</div></fieldset></div></div>
  );
}

const PAPERS = [["giay", "Giấy"], ["nang", "Nắng"], ["bien", "Biển"], ["dem", "Đêm"]] as const;
export function ReadingSample({ title, lines }: { title: string; lines: string[] }) {
  const [paper, setPaper] = useState<string>("nang"), [size, setSize] = useState(19);
  return (
    <div className="rs"><div className="rd" data-n={paper} style={{ "--fs": `${size}px` } as React.CSSProperties}><h3>{title}</h3>{lines.map((l, i) => <p key={i}>{l}</p>)}</div>
      <div className="acts" role="group" aria-label="Chỉnh trang đọc">{PAPERS.map(([k, v]) => <button key={k} type="button" className="sb" aria-pressed={k === paper} onClick={() => setPaper(k)}>{v}</button>)}
        <button type="button" className="sb" aria-label="Chữ nhỏ hơn" disabled={size <= 15} onClick={() => setSize(size - 2)}>A−</button><button type="button" className="sb" aria-label="Chữ to hơn" disabled={size >= 27} onClick={() => setSize(size + 2)}>A+</button></div></div>
  );
}
