import { z } from "zod";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { updateInternalNote } from "@/server/services/order-workflow.service";

export const PATCH = adminHandler<{ id: string }>("order:view", async (req, { params, actor }) => {
  const { internalNote } = await parseBody(req, z.object({ internalNote: z.string().trim().max(2000) }));
  await updateInternalNote((await params).id, internalNote, actor);
  return { ok: true };
});
