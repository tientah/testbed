import { productBulkSchema } from "@/lib/validators/admin-product";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { bulkProducts } from "@/server/services/admin/product.admin";

export const POST = adminHandler("product:manage", async (req, { actor }) => {
  const { ids, action, tag } = await parseBody(req, productBulkSchema);
  await bulkProducts(ids, action, tag, actor);
  await invalidate("products");
  return { ok: true };
});
