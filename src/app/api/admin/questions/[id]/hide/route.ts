import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { hideQuestion } from "@/server/services/admin/content.admin";

export const POST = adminHandler<{ id: string }>("content:moderate", async (_req, { params, actor }) => {
  await hideQuestion((await params).id, actor);
  await invalidate("reviews");
  return { ok: true };
});
