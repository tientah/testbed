import { flashSaleInputSchema } from "@/lib/validators/admin-promotion";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteFlashSale, saveFlashSale } from "@/server/services/admin/promotion.admin";

export const PATCH = adminHandler<{ id: string }>("marketing:manage", async (req, { params, actor }) => {
  const r = await saveFlashSale((await params).id, await parseBody(req, flashSaleInputSchema), actor);
  await invalidate("promotions");
  return r;
});
export const DELETE = adminHandler<{ id: string }>("marketing:manage", async (_req, { params, actor }) => {
  await deleteFlashSale((await params).id, actor);
  await invalidate("promotions");
  return { ok: true };
});
