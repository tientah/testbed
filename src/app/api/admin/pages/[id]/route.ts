import { pageInputSchema } from "@/lib/validators/content";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deletePage, savePage } from "@/server/services/admin/page.admin";

export const PATCH = adminHandler<{ id: string }>("content:manage", async (req, { params, actor }) => {
  const r = await savePage((await params).id, await parseBody(req, pageInputSchema), actor);
  await invalidate("pages");
  return r;
});
export const DELETE = adminHandler<{ id: string }>("content:manage", async (_req, { params, actor }) => {
  await deletePage((await params).id, actor);
  await invalidate("pages");
  return { ok: true };
});
