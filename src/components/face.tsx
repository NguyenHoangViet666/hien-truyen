const P = "#3a1730", W = "#fff";
const eyes = (y: number, f = P) => <><circle cx="18" cy={y} r="2.6" fill={f} /><circle cx="30" cy={y} r="2.6" fill={f} /></>;
/** Mặt giấy cắt, lấy từ nhân vật trong các truyện. Tính theo id nên mỗi người luôn một mặt. */
const FACES = [
  { bg: "#3c3277", in: <><path d="M9 9l9 7h12l9-7v18q-1 14-15 14T9 27z" fill={W} /><path d="M12 15l4 3-4 3zM36 15l-4 3 4 3z" fill="#f5a08a" />{eyes(26)}<path d="M21 32h6l-3 4z" fill={P} /></> },
  { bg: "#f7b733", in: <><path d="M9 9l9 7h12l9-7v18q-1 14-15 14T9 27z" fill={P} />{eyes(26, "#ffe9a8")}<path d="M21 32h6l-3 3z" fill="#f28f9b" /></> },
  { bg: "#f0835c", in: <><path d="M10 48q-2-20 8-24 6-14 18-10l12 8-13 2q-6 8-4 24z" fill={W} /><path d="M34 15l14 7-13 2z" fill="#f7b733" /><circle cx="30" cy="19" r="2.6" fill={P} /></> },
  { bg: "#b9d24a", in: <><path d="M9 20h30q3 21-8 22H17Q6 41 9 20z" fill="#2a1530" /><ellipse cx="24" cy="19" rx="17" ry="4.5" fill="#2a1530" />{eyes(28, W)}<path d="M18 35q6-4 12 0" stroke="#e2564a" strokeWidth="3" fill="none" strokeLinecap="round" /></> },
  { bg: "#a9d8b8", in: <><path d="M24 8v6" stroke="#5c8fa8" strokeWidth="3" /><rect x="8" y="14" width="32" height="26" rx="8" fill="#5c8fa8" /><rect x="12" y="19" width="24" height="15" rx="6" fill="#163845" />{eyes(26, "#ffe9a8")}</> },
  { bg: "#8fd0d6", in: <><path d="M4 48q2-20 20-20t20 20z" fill="#b0652b" /><path d="M14 27q0-15 10-15t10 15-10 12-10-12z" fill="#7fa34a" />{eyes(24)}<path d="M20 31q4 3 8 0" stroke={P} strokeWidth="2.2" fill="none" strokeLinecap="round" /></> },
  { bg: "#ffe0a0", in: <><path d="M8 44q-2-28 17-28 13 0 14 12l7 3-7 3q-3 10-13 10z" fill="#c9382c" /><path d="M39 28l8 3-8 3z" fill="#f58a1f" /><circle cx="31" cy="26" r="3" fill={W} /><path d="M12 36q8 6 14-2" stroke="#7d1d18" strokeWidth="3" fill="none" strokeLinecap="round" /></> },
];
export const Face = ({ id }: { id: number }) => {
  const f = FACES[id % FACES.length]!;
  return <svg className="fc" viewBox="0 0 48 48" aria-hidden="true" style={{ background: f.bg }}>{f.in}</svg>;
};
