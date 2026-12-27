import type { Role } from "../db/schema";

export const ROLES: Record<Role, string> = { reader: "Độc giả", author: "Tác giả", mod: "Kiểm duyệt", admin: "Quản trị" };
/** Người trực: xem được hàng chờ kiểm duyệt. */
export const isStaff = (role?: Role) => role === "mod" || role === "admin";
