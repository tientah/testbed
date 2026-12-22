import { bannerInputSchema } from "@/lib/validators/admin-marketing";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteBanner, saveBanner } from "@/server/services/admin/marketing.admin";

export const PATCH = adminHandler<{ id: string }>("marketing:manage", async (req, { params, actor }) => {
  const b = await saveBanner((await params).id, await parseBody(req, bannerInputSchema), actor);
  await invalidate("banners");
  return b;
});
export const DELETE = adminHandler<{ id: string }>("marketing:manage", async (_req, { params, actor }) => {
  await deleteBanner((await params).id, actor);
  await invalidate("banners");
  return { ok: true };
});
