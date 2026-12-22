import { comboInputSchema } from "@/lib/validators/admin-promotion";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { deleteCombo, saveCombo } from "@/server/services/admin/promotion.admin";

export const PATCH = adminHandler<{ id: string }>("marketing:manage", async (req, { params, actor }) => saveCombo((await params).id, await parseBody(req, comboInputSchema), actor));
export const DELETE = adminHandler<{ id: string }>("marketing:manage", async (_req, { params, actor }) => {
  await deleteCombo((await params).id, actor);
  return { ok: true };
});
