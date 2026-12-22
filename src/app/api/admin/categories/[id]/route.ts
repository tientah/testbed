import { categoryInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteCategory, updateCategory } from "@/server/services/admin/catalog.admin";

export const PATCH = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const c = await updateCategory((await params).id, await parseBody(req, categoryInputSchema), actor);
  await invalidate("categories", "products");
  return c;
});

export const DELETE = adminHandler<{ id: string }>("product:manage", async (_req, { params, actor }) => {
  await deleteCategory((await params).id, actor);
  await invalidate("categories", "products");
  return { ok: true };
});
