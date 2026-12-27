import type { Metadata } from "next";
import Link from "next/link";
import { Books } from "@/components/bits";
import { GENRES, isGenre } from "@/lib/domain/catalog";
import { searchStories } from "@/lib/services/catalog";

export const metadata: Metadata = { title: "Kho truyện" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Kho({ searchParams }: PageProps<"/kho">) {
  const p = await searchParams;
  const q = one(p.q).slice(0, 80), g = one(p["the-loai"]), tt = one(p["tinh-trang"]), xep = one(p.xep);
  const page = Math.min(1000, Math.max(1, Number.parseInt(one(p.trang)) || 1));
  const { items, total, pages } = await searchStories({ q, page, genre: isGenre(g) ? g : undefined, state: tt === "ra" || tt === "xong" ? tt : undefined, sort: xep === "doc" ? "doc" : "moi" });
  const cur: Record<string, string> = { q, "the-loai": g, "tinh-trang": tt, xep };
  const url = (c: Record<string, string>) => { const s = new URLSearchParams(Object.entries({ ...cur, ...c }).filter(([, v]) => v)).toString(); return s ? `/kho?${s}` : "/kho"; };
  const chip = (k: string, v: string, label: string) => <Link key={k + v} href={url({ [k]: v })} scroll={false} aria-current={cur[k] === v ? "true" : undefined}>{label}</Link>;
  return (
    <section className="shelf"><div className="in">
      <div className="tools"><h1>Kho truyện</h1><form action="/kho" role="search" key={q}><input id="q" name="q" type="search" defaultValue={q} placeholder="Tìm tên truyện, tác giả" aria-label="Tìm truyện" />{Object.entries(cur).map(([k, v]) => k !== "q" && v && <input key={k} type="hidden" name={k} value={v} />)}<button className="b">Tìm</button></form></div>
      <nav className="chips" aria-label="Thể loại">{chip("the-loai", "", "Mọi thể loại")}{Object.entries(GENRES).map(([k, v]) => chip("the-loai", k, v))}</nav>
      <nav className="chips min" aria-label="Tình trạng và sắp xếp">{chip("tinh-trang", "", "Mọi tình trạng")}{chip("tinh-trang", "ra", "Đang ra")}{chip("tinh-trang", "xong", "Hoàn thành")}{xep === "doc" ? chip("xep", "", "Xếp theo mới cập nhật") : chip("xep", "doc", "Xếp theo đọc nhiều")}</nav>
      {items.length ? <Books items={items} /> : <p className="none">Không có truyện nào khớp{q ? ` với “${q}”` : ""}. Thử tên khác hoặc <Link href="/kho">bỏ hết bộ lọc</Link>.</p>}
      {pages > 1 && <nav className="pages" aria-label="Trang">{page > 1 && <Link className="b w" href={url({ trang: String(page - 1) })}>Trang trước</Link>}<span>Trang {page} trên {pages}, {total} truyện</span>{page < pages && <Link className="b w" href={url({ trang: String(page + 1) })}>Trang sau</Link>}</nav>}
    </div></section>
  );
}
