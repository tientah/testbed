import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { getMyOrder } from "@/server/services/order.service";

export const GET = handler<{ code: string }>(async (_req, { params }) => {
  const user = await requireUser();
  return getMyOrder(user.id, (await params).code);
});
