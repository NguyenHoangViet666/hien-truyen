import { eq } from "drizzle-orm";
import { transaction } from "../db";
import { stories, users } from "../db/schema";
import { demoOn, isDemoEmail } from "../demo";
import { UserError } from "../errors";
import type { SessionUser } from "./auth";
import { searchText } from "./studio";

/** Tài khoản mẫu nhiều người dùng chung, một người đổi là người sau hết vào được. */
export const isShared = (u: Pick<SessionUser, "email">) => demoOn() && isDemoEmail(u.email);
export function mustOwn(u: Pick<SessionUser, "email">) {
  if (isShared(u)) throw new UserError("Tài khoản mẫu được giữ nguyên để người sau còn vào thử");
}

/** Đổi tên thì phần chữ dùng để tìm kiếm của mọi truyện cũng phải đổi theo. */
export const updateProfile = (userId: number, input: { name: string; bio: string }) =>
  transaction(async (tx) => {
    await tx.update(users).set(input).where(eq(users.id, userId));
    for (const s of await tx.select({ id: stories.id, title: stories.title }).from(stories).where(eq(stories.authorId, userId)))
      await tx.update(stories).set({ searchText: searchText(s.title, input.name) }).where(eq(stories.id, s.id));
  });
