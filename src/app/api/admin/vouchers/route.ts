import { voucherInputSchema } from "@/lib/validators/admin-marketing";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { listVouchers, saveVoucher } from "@/server/services/admin/marketing.admin";

export const GET = adminHandler("marketing:manage", async () => listVouchers());
export const POST = adminHandler("marketing:manage", async (req, { actor }) => saveVoucher(null, await parseBody(req, voucherInputSchema), actor));
