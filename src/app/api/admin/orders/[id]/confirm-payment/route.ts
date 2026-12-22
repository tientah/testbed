import { adminHandler } from "@/server/admin/handler";
import { confirmPayment } from "@/server/services/order-workflow.service";

export const POST = adminHandler<{ id: string }>("order:manage", async (_req, { params, actor }) => {
  await confirmPayment((await params).id, actor);
  return { ok: true };
});
