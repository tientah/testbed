/**
 * Tạo Prisma Client cho SQLite.
 * File này KHÔNG import "server-only" để seed script và test (chạy bằng Node thuần) dùng lại được.
 * Code trong app luôn import `db` từ "@/server/db".
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

export function createPrismaClient(url = process.env.DATABASE_URL ?? "file:./prisma/dev.db") {
  const adapter = new PrismaBetterSqlite3({ url, timeout: 5000 });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export type DbClient = ReturnType<typeof createPrismaClient>;

/** Client bên trong `db.$transaction(async (tx) => …)` */
export type TxClient = Parameters<Parameters<DbClient["$transaction"]>[0]>[0];

/** Service nhận `tx` tùy chọn để ghép vào transaction lớn hơn */
export type Db = DbClient | TxClient;
