import { z } from "zod";
import { ORDER_STATUS } from "@/lib/constants";
import { requireUser } from "@/server/auth/session";
import { handler, parseQuery } from "@/server/http";
import { listMyOrders } from "@/server/services/order.service";

const schema = z.object({
  status: ORDER_STATUS.schema.optional(),
  page: z.coerce.number().int().min(1).optional(),
});

/** GET /api/orders — đơn của tôi */
export const GET = handler(async (req) => {
  const user = await requireUser();
  const q = parseQuery(req, schema);
  return listMyOrders(user.id, q);
});
