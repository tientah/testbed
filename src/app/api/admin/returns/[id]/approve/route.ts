import { adminHandler } from "@/server/admin/handler";
import { approveReturn } from "@/server/services/return.service";

export const POST = adminHandler<{ id: string }>("return:manage", async (_req, { params, actor }) => {
  await approveReturn((await params).id, actor);
  return { ok: true };
});
