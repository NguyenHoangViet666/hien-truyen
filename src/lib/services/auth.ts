import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { loginFailures, sessions, users, type User } from "../db/schema";
import { UserError } from "../errors";

const DAYS = 30;
const MAX_FAILS = 8;
const LOCK_MINUTES = 10;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

async function matches(password: string, stored: string) {
  const [salt = "", key = ""] = stored.split(":");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
}

export async function userIdByEmail(email: string) {
  const [u] = await db().select({ id: users.id }).from(users).where(eq(users.email, email));
  return u?.id ?? null;
}

/** So với bản băm giả khi email không tồn tại, để thời gian trả lời không lộ email nào có tài khoản. */
const DUMMY = `${"00".repeat(16)}:${"00".repeat(32)}`;
const sha = (token: string) => createHash("sha256").update(token).digest("hex");
const duplicate = (e: unknown) => ((e as { cause?: { code?: string } }).cause ?? (e as { code?: string })).code === "ER_DUP_ENTRY";

export async function register(input: { name: string; email: string; password: string }): Promise<number> {
  const passwordHash = await hashPassword(input.password);
  try {
    const [r] = await db().insert(users).values({ name: input.name, email: input.email.toLowerCase(), passwordHash });
    return r.insertId;
  } catch (e) {
    if (duplicate(e)) throw new UserError("Email này đã có tài khoản");
    throw e;
  }
}

/** Kiểm email và mật khẩu, có chặn khi sai quá nhiều lần. */
async function checkPassword(rawEmail: string, password: string, wrong: string): Promise<User> {
  const email = rawEmail.toLowerCase();
  const now = new Date();
  const [fail] = await db().select().from(loginFailures).where(and(eq(loginFailures.email, email), gt(loginFailures.resetAt, now)));
  if (fail && fail.count >= MAX_FAILS) throw new UserError(`Sai quá nhiều lần. Thử lại sau ${LOCK_MINUTES} phút`);

  const [u] = await db().select().from(users).where(eq(users.email, email));
  const ok = await matches(password, u?.passwordHash ?? DUMMY);
  if (!u || !ok) {
    const resetAt = new Date(now.getTime() + LOCK_MINUTES * 60_000);
    await db().insert(loginFailures).values({ email, count: 1, resetAt }).onDuplicateKeyUpdate({
      set: { count: sql`if(${loginFailures.resetAt} > ${now}, ${loginFailures.count} + 1, 1)`, resetAt },
    });
    throw new UserError(wrong);
  }
  await db().delete(loginFailures).where(eq(loginFailures.email, email));
  return u;
}

export async function login(email: string, password: string): Promise<number> {
  const u = await checkPassword(email, password, "Email hoặc mật khẩu không đúng");
  if (u.locked) throw new UserError("Tài khoản này đang bị khóa");
  return u.id;
}

export async function openSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db().delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  await db().insert(sessions).values({ tokenHash: sha(token), userId, expiresAt });
  return { token, expiresAt };
}

export type SessionUser = Pick<User, "id" | "name" | "email" | "role" | "bio">;

export async function userOfSession(token: string): Promise<SessionUser | null> {
  const [u] = await db()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, bio: users.bio })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha(token)), gt(sessions.expiresAt, new Date()), eq(users.locked, false)));
  return u ?? null;
}

export const closeSession = (token: string) => db().delete(sessions).where(eq(sessions.tokenHash, sha(token)));

export const becomeAuthor = (userId: number) =>
  db().update(users).set({ role: "author" }).where(and(eq(users.id, userId), eq(users.role, "reader")));

export const otherSessions = (userId: number, token: string) =>
  db().$count(sessions, and(eq(sessions.userId, userId), ne(sessions.tokenHash, sha(token)), gt(sessions.expiresAt, new Date())));

export const closeOtherSessions = (userId: number, token: string) =>
  db().delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, sha(token))));

/** Đổi xong thì các máy khác phải đăng nhập lại, phòng khi mật khẩu cũ đã lộ. */
export async function changePassword(user: SessionUser, token: string, current: string, next: string) {
  await checkPassword(user.email, current, "Mật khẩu hiện tại không đúng");
  await db().update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await closeOtherSessions(user.id, token);
}
