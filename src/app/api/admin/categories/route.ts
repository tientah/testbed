import { categoryInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { createCategory, listAdminCategories } from "@/server/services/admin/catalog.admin";

export const GET = adminHandler("product:view", async () => listAdminCategories());

export const POST = adminHandler("product:manage", async (req, { actor }) => {
  const c = await createCategory(await parseBody(req, categoryInputSchema), actor);
  await invalidate("categories", "products");
  return c;
});
