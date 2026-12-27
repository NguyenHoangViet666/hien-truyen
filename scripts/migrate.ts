import { existsSync } from "node:fs";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { db } from "../src/lib/db";
if (existsSync(".env")) process.loadEnvFile();
await migrate(db(), { migrationsFolder: "drizzle" });
await db().$client.end();
console.log("Đã cập nhật cấu trúc database");
