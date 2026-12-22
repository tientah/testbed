import { comboInputSchema } from "@/lib/validators/admin-promotion";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { listCombos, saveCombo } from "@/server/services/admin/promotion.admin";

export const GET = adminHandler("marketing:manage", async () => listCombos());
export const POST = adminHandler("marketing:manage", async (req, { actor }) => saveCombo(null, await parseBody(req, comboInputSchema), actor));
