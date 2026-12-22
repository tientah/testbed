import { specGroupInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteSpecGroup, updateSpecGroup } from "@/server/services/admin/catalog.admin";

export const PATCH = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const g = await updateSpecGroup((await params).id, await parseBody(req, specGroupInputSchema), actor);
  await invalidate("products");
  return g;
});

export const DELETE = adminHandler<{ id: string }>("product:manage", async (_req, { params, actor }) => {
  await deleteSpecGroup((await params).id, actor);
  await invalidate("products");
  return { ok: true };
});
