import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

type Db = MySql2Database<typeof schema> & { $client: mysql.Pool };
const g = globalThis as unknown as { __db?: Db };

function open(): Db {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("Thiếu DATABASE_URL, xem .env.example");
  return drizzle(mysql.createPool({ uri, connectionLimit: 10, timezone: "Z" }), { schema, mode: "default" });
}

/** Mở kết nối ở lần dùng đầu tiên, để build không cần database. */
export const db = () => (g.__db ??= open());
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
