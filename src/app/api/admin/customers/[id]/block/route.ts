import { adminHandler } from "@/server/admin/handler";
import { setCustomerBlocked } from "@/server/services/admin/customer.admin";

export const POST = adminHandler<{ id: string }>("customer:manage", async (_req, { params, actor }) => {
  await setCustomerBlocked((await params).id, true, actor);
  return { ok: true };
});
