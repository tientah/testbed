import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { confirmReceipt, getReceipt } from "@/server/services/admin/inventory.admin";

export const POST = adminHandler<{ id: string }>("inventory:manage", async (_req, { params, actor }) => {
  const { id } = await params;
  await confirmReceipt(id, actor);
  await invalidate("products");
  return getReceipt(id);
});
