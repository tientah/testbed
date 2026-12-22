import { returnCompleteSchema } from "@/lib/validators/returns";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { completeReturn } from "@/server/services/return.service";

export const POST = adminHandler<{ id: string }>("return:manage", async (req, { params, actor }) => completeReturn((await params).id, await parseBody(req, returnCompleteSchema), actor));
