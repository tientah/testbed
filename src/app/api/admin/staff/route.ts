import { staffCreateSchema } from "@/lib/validators/staff";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { createStaff, listStaff } from "@/server/services/admin/staff.admin";

export const GET = adminHandler("staff:manage", async () => listStaff());
export const POST = adminHandler("staff:manage", async (req, { actor }) => createStaff(await parseBody(req, staffCreateSchema), actor));
