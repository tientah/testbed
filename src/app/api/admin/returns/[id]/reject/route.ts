import { returnRejectSchema } from "@/lib/validators/returns";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { rejectReturn } from "@/server/services/return.service";

export const POST = adminHandler<{ id: string }>("return:manage", async (req, { params, actor }) => {
  await rejectReturn((await params).id, (await parseBody(req, returnRejectSchema)).reason, actor);
  return { ok: true };
});
