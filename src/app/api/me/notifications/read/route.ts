import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { markRead } from "@/server/services/notification.service";

export const POST = handler(async (req) => {
  const user = await requireUser();
  const { id } = await parseBody(req, z.object({ id: z.string().optional() }));
  await markRead(user.id, id);
  return { ok: true };
});
