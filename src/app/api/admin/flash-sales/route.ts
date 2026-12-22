import { flashSaleInputSchema } from "@/lib/validators/admin-promotion";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { listFlashSales, saveFlashSale } from "@/server/services/admin/promotion.admin";

export const GET = adminHandler("marketing:manage", async () => listFlashSales());
export const POST = adminHandler("marketing:manage", async (req, { actor }) => {
  const r = await saveFlashSale(null, await parseBody(req, flashSaleInputSchema), actor);
  await invalidate("promotions");
  return r;
});
