import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

type Db = MySql2Database<typeof schema> & { $client: mysql.Pool };
const g = globalThis as unknown as { __db?: Db };

function open(): Db {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("Thiếu DATABASE_URL, xem .env.example");
  const pool = mysql.createPool({
    uri, timezone: "Z", connectionLimit: 5, maxIdle: 1, idleTimeout: 10_000,
    // Database ở máy khác thì luôn mã hóa đường truyền và kiểm tra chứng chỉ.
    ...(["localhost", "127.0.0.1"].includes(new URL(uri).hostname) ? {} : { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }),
  });
  // Trên Vercel: giữ máy chủ sống đủ lâu để đóng kết nối rảnh. Nơi khác thì không làm gì.
  attachDatabasePool(pool.pool as unknown as Parameters<typeof attachDatabasePool>[0]);
  return drizzle(pool, { schema, mode: "default" });
}

/** Mở kết nối ở lần dùng đầu tiên, để build không cần database. */
export const db = () => (g.__db ??= open());
/**
 * Đọc bản mới nhất ở mỗi câu lệnh thay vì bản chụp lúc mở transaction. Nhờ vậy sau khi chờ được khóa thì thấy
 * ngay thay đổi của người vừa nhả khóa, cả trên MySQL lẫn TiDB.
 */
export const transaction = <T>(work: (tx: Tx) => Promise<T>) => db().transaction(work, { isolationLevel: "read committed" });
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
