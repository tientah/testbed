import type { AdminRole } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { notifyOrderStatus } from "@/server/services/notify.service";
import { transitionOrder, transitionSchema } from "@/server/services/order-workflow.service";

/** POST /api/admin/orders/:id/transition — quyền cụ thể kiểm tra theo máy trạng thái */
export const POST = adminHandler<{ id: string }>("order:view", async (req, { params, actor }) => {
  const input = await parseBody(req, transitionSchema);
  if (!hasPermission(actor.role, "order:manage") && !hasPermission(actor.role, "order:ship")) {
    throw new AppError("FORBIDDEN", "Bạn không có quyền xử lý đơn hàng");
  }
  const r = await transitionOrder((await params).id, input, { actor: { type: "STAFF", role: actor.role as AdminRole }, userId: actor.id, staff: actor });
  if (input.to === "SHIPPING" || input.to === "CANCELLED") await invalidate("products");
  await notifyOrderStatus(r.code).catch((e) => console.error("[mail]", e));
  return r;
});
