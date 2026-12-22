import { receiptInputSchema } from "@/lib/validators/admin-inventory";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { listReceipts, saveReceipt } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler("inventory:view", async (req) => {
  const sp = new URL(req.url).searchParams;
  return listReceipts({ type: sp.get("type") ?? undefined, status: sp.get("status") ?? undefined, page: Number(sp.get("page")) || 1 });
});

export const POST = adminHandler("inventory:manage", async (req, { actor }) => saveReceipt(null, await parseBody(req, receiptInputSchema), actor));
