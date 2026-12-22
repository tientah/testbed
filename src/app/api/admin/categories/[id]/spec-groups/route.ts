import { specGroupInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { createSpecGroup, getSpecSchema } from "@/server/services/admin/catalog.admin";

export const GET = adminHandler<{ id: string }>("product:view", async (_req, { params }) => getSpecSchema((await params).id));

export const POST = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const g = await createSpecGroup((await params).id, await parseBody(req, specGroupInputSchema), actor);
  await invalidate("products");
  return g;
});
