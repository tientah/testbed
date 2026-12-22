import { receiptInputSchema } from "@/lib/validators/admin-inventory";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { deleteReceipt, getReceipt, saveReceipt } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler<{ id: string }>("inventory:view", async (_req, { params }) => getReceipt((await params).id));

export const PATCH = adminHandler<{ id: string }>("inventory:manage", async (req, { params, actor }) =>
  saveReceipt((await params).id, await parseBody(req, receiptInputSchema), actor),
);

export const DELETE = adminHandler<{ id: string }>("inventory:manage", async (_req, { params, actor }) => {
  await deleteReceipt((await params).id, actor);
  return { ok: true };
});
