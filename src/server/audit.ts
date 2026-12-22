/** Nhật ký thao tác admin — AD-91 (lộ trình 3.13). */
import "server-only";
import type { Db } from "@/server/db";

export type Actor = { id: string; role: string; ip: string | null };

const MAX_JSON = 20_000;

function toJson(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = JSON.stringify(v, (_k, val) => (typeof val === "bigint" ? Number(val) : val));
  return s.length > MAX_JSON ? `${s.slice(0, MAX_JSON)}…` : s;
}

/** Ghi trong cùng transaction với thay đổi để không có thay đổi nào thiếu log */
export async function audit(
  client: Db,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  data: { before?: unknown; after?: unknown } = {},
) {
  await client.auditLog.create({
    data: {
      actorId: actor.id,
      action,
      entityType,
      entityId,
      before: toJson(data.before),
      after: toJson(data.after),
      ip: actor.ip,
    },
  });
}
