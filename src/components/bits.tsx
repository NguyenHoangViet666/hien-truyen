import Link from "next/link";
import type { Scene } from "@/lib/domain/catalog";
import { Cover } from "./cover";

export const Edge = ({ fill }: { fill: string }) => (
  <svg className="edge" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 41V22C70 6 130 8 200 20S330 34 410 20 540 4 620 16 760 34 840 22 970 6 1050 14 1160 28 1200 22V41z" fill={fill} /></svg>
);
export const Logo = () => (
  <Link className="logo" href="/"><svg width="38" height="34" viewBox="0 0 38 34" aria-hidden="true"><path d="M1 15Q12 12 19 1q7 11 18 14l-3 5H4z" fill="#c9382c" /><path className="page" d="M7 21h24v12q-7-3-12 0-5-3-12 0z" fill="#3a1730" /><path d="M19 23v9" stroke="#f7b733" strokeWidth="2" /></svg>Hiên Truyện</Link>
);

type Book = { id: number; slug: string; title: string; scene: Scene; author: string };
/** Sách trên kệ cao thấp khác nhau, tính theo id nên không nhảy giữa các lần tải. */
export const Books = ({ items, morph = true, author = true, extra }: { items: Book[]; morph?: boolean; author?: boolean; extra?: (b: Book) => React.ReactNode }) => (
  <div className="books">
    {items.map((b) => (
      <Link key={b.id} className="bk" href={`/truyen/${b.slug}`} transitionTypes={["mo-sach"]}>
        <div className="stand"><Cover title={b.title} scene={b.scene} morph={morph ? b.slug : undefined} width={`${90 + ((b.id * 7) % 11)}%`} /></div>
        <div className="plank" /><b>{b.title}</b>{author && <span>{b.author}</span>}{extra?.(b)}
      </Link>
    ))}
  </div>
);
