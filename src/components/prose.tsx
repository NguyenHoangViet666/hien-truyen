"use client";
import { useState } from "react";
import { paragraphs, spoilers } from "@/lib/domain/text";

function Spoiler({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return open ? <span className="sp on">{text}</span> : <button type="button" className="sp" onClick={() => setOpen(true)}>Tiết lộ nội dung, bấm để xem</button>;
}
/** Chữ người dùng viết: mỗi dòng một đoạn, chỗ kẹp giữa ||hai cặp gạch|| thì che lại. */
export const Prose = ({ text }: { text: string }) => (
  <div className="pr">{paragraphs(text).map((p, i) => <p key={i}>{spoilers(p).map((s, k) => (s.hide ? <Spoiler key={k} text={s.text} /> : s.text))}</p>)}</div>
);
