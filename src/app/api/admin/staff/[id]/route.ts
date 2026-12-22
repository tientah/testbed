import { staffUpdateSchema } from "@/lib/validators/staff";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { updateStaff } from "@/server/services/admin/staff.admin";

export const PATCH = adminHandler<{ id: string }>("staff:manage", async (req, { params, actor }) => {
  await updateStaff((await params).id, await parseBody(req, staffUpdateSchema), actor);
  return { ok: true };
});
