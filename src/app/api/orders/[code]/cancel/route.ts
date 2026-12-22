import { cancelOrderSchema } from "@/lib/validators/checkout";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { cancelMyOrder, getMyOrder } from "@/server/services/order.service";

export const POST = handler<{ code: string }>(async (req, { params }) => {
  const user = await requireUser();
  const { reason } = await parseBody(req, cancelOrderSchema);
  const { code } = await params;
  await cancelMyOrder(user.id, code, reason);
  return getMyOrder(user.id, code);
});
