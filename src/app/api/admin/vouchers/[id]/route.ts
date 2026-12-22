import { voucherInputSchema } from "@/lib/validators/admin-marketing";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { deleteVoucher, saveVoucher } from "@/server/services/admin/marketing.admin";

export const PATCH = adminHandler<{ id: string }>("marketing:manage", async (req, { params, actor }) =>
  saveVoucher((await params).id, await parseBody(req, voucherInputSchema), actor),
);
export const DELETE = adminHandler<{ id: string }>("marketing:manage", async (_req, { params, actor }) => {
  await deleteVoucher((await params).id, actor);
  return { ok: true };
});
