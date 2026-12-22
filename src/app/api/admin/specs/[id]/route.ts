import { specInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteSpec, updateSpec } from "@/server/services/admin/catalog.admin";

export const PATCH = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const s = await updateSpec((await params).id, await parseBody(req, specInputSchema), actor);
  await invalidate("products");
  return s;
});

export const DELETE = adminHandler<{ id: string }>("product:manage", async (_req, { params, actor }) => {
  await deleteSpec((await params).id, actor);
  await invalidate("products");
  return { ok: true };
});
