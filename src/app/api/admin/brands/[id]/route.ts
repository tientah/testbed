import { brandInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteBrand, saveBrand } from "@/server/services/admin/catalog.admin";

export const PATCH = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const b = await saveBrand((await params).id, await parseBody(req, brandInputSchema), actor);
  await invalidate("brands", "products");
  return b;
});

export const DELETE = adminHandler<{ id: string }>("product:manage", async (_req, { params, actor }) => {
  await deleteBrand((await params).id, actor);
  await invalidate("brands", "products");
  return { ok: true };
});
