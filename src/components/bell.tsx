"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { markSeen } from "@/app/actions";

export function Bell({ initial }: { initial: number }) {
  const path = usePathname(), first = useRef(true);
  const [count, setCount] = useState(initial);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const stop = new AbortController();
    fetch("/api/thong-bao", { signal: stop.signal }).then((r) => r.json()).then((d: { n: number }) => setCount(d.n)).catch(() => {});
    return () => stop.abort();
  }, [path]);
  const n = path === "/thong-bao" ? 0 : count;
  return (
    <Link className="acc bell" href="/thong-bao" aria-label={n ? `Thông báo, ${n} tin mới` : "Thông báo"}>
      <svg width="24" height="26" viewBox="0 0 24 26" aria-hidden="true"><path d="M12 2q8 1 8 9 0 6 3 9H1q3-3 3-9 0-8 8-9z" fill="#3a1730" /><path d="M8.5 22h7q-.6 3-3.5 3t-3.5-3z" fill="#c9382c" /></svg>
      {n > 0 && <b>{n > 99 ? "99+" : n}</b>}
    </Link>
  );
}

/** Mở trang thông báo là coi như đã xem. Dòng mới vẫn giữ màu nổi cho tới lần mở sau. */
export function MarkSeen({ upTo }: { upTo: number }) {
  useEffect(() => { void markSeen(upTo); }, [upTo]);
  return null;
}
