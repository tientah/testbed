import "server-only";
import { createPrismaClient, type DbClient } from "./client";

export type { Db, DbClient, TxClient } from "./client";

// Giữ một instance duy nhất khi dev (hot reload tạo lại module)
const globalForDb = globalThis as unknown as { __db?: DbClient };

export const db: DbClient = globalForDb.__db ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForDb.__db = db;
