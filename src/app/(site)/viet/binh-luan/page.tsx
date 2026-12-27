import type { Metadata } from "next";
import Link from "next/link";
import { Pager, StudioDesk } from "@/components/desk";
import { Inbox } from "@/components/inbox";
import { inbox } from "@/lib/services/studio";
import { requireAuthor } from "@/lib/session";

export const metadata: Metadata = { title: "Bình luận" };
export default async function StudioComments({ searchParams }: PageProps<"/viet/binh-luan">) {
  const u = await requireAuthor("/viet/binh-luan"), sp = await searchParams, all = sp.loc === "tat-ca", page = Math.min(1000, Math.max(1, Number.parseInt(String(sp.trang)) || 1));
  const { items, total, pages } = await inbox(u, !all, page);
  const url = (n: number) => { const s = new URLSearchParams({ ...(all && { loc: "tat-ca" }), ...(n > 1 && { trang: String(n) }) }).toString(); return `/viet/binh-luan${s ? `?${s}` : ""}`; };
  return (
    <StudioDesk user={u} here="/viet/binh-luan"><h1>Bình luận</h1>
      <nav className="acts flt" aria-label="Lọc"><Link className="sb" href="/viet/binh-luan" aria-current={all ? undefined : "true"}>Chưa trả lời</Link><Link className="sb" href="/viet/binh-luan?loc=tat-ca" aria-current={all ? "true" : undefined}>Tất cả</Link></nav>
      {items.length ? <Inbox items={items} /> : <p className="empty">{all ? "Chưa có ai bình luận truyện của bạn." : "Bạn đã trả lời hết rồi."}</p>}
      <Pager page={page} pages={pages} note={`${total} bình luận`} url={url} />
    </StudioDesk>
  );
}
