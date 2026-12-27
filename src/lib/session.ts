import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isStaff } from "./domain/roles";
import { closeSession, openSession, userOfSession, type SessionUser } from "./services/auth";

const NAME = "hien_phien";

export const sessionToken = async () => (await cookies()).get(NAME)?.value;

export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await sessionToken();
  return token ? userOfSession(token) : null;
});

export async function requireUser(back = "/"): Promise<SessionUser> {
  return (await currentUser()) ?? redirect(`/dang-nhap?tiep=${encodeURIComponent(back)}`);
}
export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser("/quan-tri");
  return u.role === "admin" ? u : redirect("/");
}
/** Kiểm duyệt và quản trị. */
export async function requireStaff(): Promise<SessionUser> {
  const u = await requireUser("/kiem-duyet");
  return isStaff(u.role) ? u : redirect("/");
}
export async function requireAuthor(back = "/viet"): Promise<SessionUser> {
  const u = await requireUser(back);
  return u.role === "reader" ? redirect("/viet") : u;
}

export async function signInAs(userId: number) {
  const { token, expiresAt } = await openSession(userId);
  (await cookies()).set(NAME, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}
export async function signOutNow() {
  const jar = await cookies(), token = jar.get(NAME)?.value;
  if (token) await closeSession(token);
  jar.delete(NAME);
}
