import { z } from "zod";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { setContactStatus } from "@/server/services/admin/page.admin";

export const PATCH = adminHandler<{ id: string }>("sales:manage", async (req, { params, actor }) => {
  const { status } = await parseBody(req, z.object({ status: z.enum(["NEW", "IN_PROGRESS", "DONE"]) }));
  await setContactStatus((await params).id, status, actor);
  return { ok: true };
});
