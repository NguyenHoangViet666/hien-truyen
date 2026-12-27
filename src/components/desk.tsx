import Link from "next/link";
import { isStaff } from "@/lib/domain/roles";
import type { SessionUser } from "@/lib/services/auth";
import { queue } from "@/lib/services/moderation";
import { inbox } from "@/lib/services/studio";

type Tab = { href: string; label: string; n?: number };
/** Khung chung của bàn viết, kiểm duyệt và quản trị: thẻ mục bên trái, nội dung bên phải. */
export const Desk = ({ groups, here, children }: { groups: { name: string; tabs: Tab[] }[]; here: string; children: React.ReactNode }) => (
  <div className="in desk"><aside>{groups.map((g) => (
    <nav key={g.name} aria-label={g.name}><p>{g.name}</p>{g.tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === here ? "page" : undefined}>{t.label}{!!t.n && <b>{t.n}</b>}</Link>)}</nav>
  ))}</aside><div className="dm">{children}</div></div>
);
export async function StudioDesk({ user, here, children }: { user: SessionUser; here: string; children: React.ReactNode }) {
  const waiting = await inbox(user, true, 1, 1);
  return <Desk here={here} groups={[{ name: "Bàn viết", tabs: [{ href: "/viet", label: "Tổng quan" }, { href: "/viet/binh-luan", label: "Bình luận", n: waiting.total }, { href: "/viet/thong-ke", label: "Thống kê" }] }]}>{children}</Desk>;
}
export async function StaffDesk({ user, here, children }: { user: SessionUser; here: string; children: React.ReactNode }) {
  if (!isStaff(user.role)) return null;
  const waiting = (await queue()).length;
  return <Desk here={here} groups={[
    ...(user.role === "admin" ? [{ name: "Quản trị", tabs: [{ href: "/quan-tri", label: "Tổng quan" }, { href: "/quan-tri?muc=truyen", label: "Truyện" }, { href: "/quan-tri?muc=nguoi-dung", label: "Người dùng" }] }] : []),
    { name: "Kiểm duyệt", tabs: [{ href: "/kiem-duyet", label: "Chờ xử lý", n: waiting }, { href: "/kiem-duyet?muc=da-an", label: "Đã ẩn" }, { href: "/kiem-duyet?muc=nhat-ky", label: "Nhật ký" }] },
  ]}>{children}</Desk>;
}

export const Pager = ({ page, pages, note, url }: { page: number; pages: number; note: string; url: (page: number) => string }) =>
  pages > 1 ? <nav className="pages" aria-label="Trang">{page > 1 && <Link className="sb" href={url(page - 1)}>Trang trước</Link>}<span>Trang {page} trên {pages}, {note}</span>{page < pages && <Link className="sb" href={url(page + 1)}>Trang sau</Link>}</nav> : null;

/** Số lớn kèm một dòng giải thích. */
export const Nums = ({ items }: { items: { label: string; value: string; hint: string }[] }) => (
  <dl className="nums">{items.map((i) => <div key={i.label}><dt>{i.label}</dt><dd>{i.value}</dd><dd className="hint">{i.hint}</dd></div>)}</dl>
);
