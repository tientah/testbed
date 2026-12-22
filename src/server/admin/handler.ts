/**
 * Route handler admin: kiểm tra quyền, cung cấp `actor` (người thao tác + IP) để ghi AuditLog.
 *
 *   export const PATCH = adminHandler("product:manage", async (req, { params, actor }) => { ... });
 */
import "server-only";
import type { Permission } from "@/lib/permissions";
import type { Actor } from "@/server/audit";
import { requirePermission } from "@/server/auth/session";
import { getClientIp, handler } from "@/server/http";

export function adminHandler<P = Record<string, string>>(
  permission: Permission | readonly Permission[],
  fn: (req: Request, ctx: { params: Promise<P>; actor: Actor }) => Promise<unknown>,
) {
  return handler<P>(async (req, ctx) => {
    const user = await requirePermission(permission);
    const ip = getClientIp(req.headers);
    const actor: Actor = { id: user.id, role: user.role, ip: ip === "unknown" ? null : ip };
    return fn(req, { params: ctx.params, actor });
  });
}
