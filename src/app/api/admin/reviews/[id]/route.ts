import { moderateSchema } from "@/lib/validators/interaction";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { moderateReview } from "@/server/services/admin/content.admin";

export const PATCH = adminHandler<{ id: string }>("content:moderate", async (req, { params, actor }) => {
  await moderateReview((await params).id, (await parseBody(req, moderateSchema)).status, actor);
  await invalidate("reviews", "products");
  return { ok: true };
});
