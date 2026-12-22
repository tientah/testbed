import { replySchema } from "@/lib/validators/interaction";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { answerQuestion } from "@/server/services/admin/content.admin";

export const POST = adminHandler<{ id: string }>("content:moderate", async (req, { params, actor }) => {
  await answerQuestion((await params).id, (await parseBody(req, replySchema)).content, actor);
  await invalidate("reviews");
  return { ok: true };
});
