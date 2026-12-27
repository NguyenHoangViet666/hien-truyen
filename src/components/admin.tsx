"use client";
import { adminStory, adminUser } from "@/app/actions";
import type { Role } from "@/lib/db/schema";
import { Act } from "./client";

export const StoryTools = ({ id, hidden, featured, live }: { id: number; hidden: boolean; featured: boolean; live: boolean }) => (
  <div className="acts">{live && !hidden && !featured && <Act run={() => adminStory(id, "dau-trang")}>Đưa lên đầu trang chủ</Act>}{hidden ? <Act key="hien" run={() => adminStory(id, "hien")}>Hiện lại</Act> : <Act key="an" className="sb r" ask="Ẩn thật" run={() => adminStory(id, "an")}>Ẩn truyện</Act>}</div>
);

const NEXT: Record<Role, { to: Role; label: string }[]> = {
  reader: [{ to: "author", label: "Cho làm tác giả" }],
  author: [{ to: "reader", label: "Về độc giả" }, { to: "mod", label: "Cho làm kiểm duyệt" }],
  mod: [{ to: "author", label: "Về tác giả" }, { to: "admin", label: "Cho làm quản trị" }],
  admin: [{ to: "mod", label: "Về kiểm duyệt" }],
};
export const UserTools = ({ id, role, locked }: { id: number; role: Role; locked: boolean }) => (
  <div className="acts">{NEXT[role].map((n) => <Act key={n.to} ask={`${n.label}, chắc chắn`} run={() => adminUser(id, { role: n.to })}>{n.label}</Act>)}{locked ? <Act key="mo" run={() => adminUser(id, { locked: false })}>Mở khóa</Act> : <Act key="khoa" className="sb r" ask="Khóa thật" run={() => adminUser(id, { locked: true })}>Khóa</Act>}</div>
);
