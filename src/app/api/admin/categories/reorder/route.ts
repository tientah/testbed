import { reorderSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { reorderCategories } from "@/server/services/admin/catalog.admin";

export const PUT = adminHandler("product:manage", async (req, { actor }) => {
  await reorderCategories((await parseBody(req, reorderSchema)).ids, actor);
  await invalidate("categories", "products");
  return { ok: true };
});
