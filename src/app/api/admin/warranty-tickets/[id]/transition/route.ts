import { warrantyTransitionSchema } from "@/lib/validators/warranty";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { transitionTicket } from "@/server/services/admin/warranty.admin";

export const POST = adminHandler<{ id: string }>("warranty:manage", async (req, { params, actor }) =>
  transitionTicket((await params).id, await parseBody(req, warrantyTransitionSchema), actor),
);
