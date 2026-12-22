import { brandInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { listAdminBrands, saveBrand } from "@/server/services/admin/catalog.admin";

export const GET = adminHandler("product:view", async () => listAdminBrands());

export const POST = adminHandler("product:manage", async (req, { actor }) => {
  const b = await saveBrand(null, await parseBody(req, brandInputSchema), actor);
  await invalidate("brands", "products");
  return b;
});
