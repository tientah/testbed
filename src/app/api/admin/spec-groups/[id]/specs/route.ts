import { specInputSchema } from "@/lib/validators/admin-catalog";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { createSpec } from "@/server/services/admin/catalog.admin";

export const POST = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const s = await createSpec((await params).id, await parseBody(req, specInputSchema), actor);
  await invalidate("products");
  return s;
});
