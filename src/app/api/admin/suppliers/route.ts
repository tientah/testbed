import { supplierInputSchema } from "@/lib/validators/admin-inventory";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { createSupplier, listSuppliers } from "@/server/services/admin/inventory.admin";

export const GET = adminHandler("inventory:view", async () => listSuppliers());
export const POST = adminHandler("inventory:manage", async (req, { actor }) => createSupplier(await parseBody(req, supplierInputSchema), actor));
