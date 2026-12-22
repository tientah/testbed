import { installmentUpdateSchema } from "@/lib/validators/installment";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { updateInstallment } from "@/server/services/installment.service";

export const PATCH = adminHandler<{ id: string }>("sales:manage", async (req, { params, actor }) => {
  await updateInstallment((await params).id, await parseBody(req, installmentUpdateSchema), actor);
  return { ok: true };
});
