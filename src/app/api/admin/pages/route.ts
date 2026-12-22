import { pageInputSchema } from "@/lib/validators/content";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { savePage } from "@/server/services/admin/page.admin";

export const POST = adminHandler("content:manage", async (req, { actor }) => {
  const r = await savePage(null, await parseBody(req, pageInputSchema), actor);
  await invalidate("pages");
  return r;
});
