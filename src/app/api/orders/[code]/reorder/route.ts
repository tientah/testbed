import { requireUser } from "@/server/auth/session";
import { getCartOwner } from "@/server/cart/owner";
import { handler } from "@/server/http";
import { addItems } from "@/server/services/cart.service";
import { getReorderItems } from "@/server/services/order.service";

/** POST /api/orders/:code/reorder — "Mua lại" */
export const POST = handler<{ code: string }>(async (_req, { params }) => {
  const user = await requireUser();
  const items = await getReorderItems(user.id, (await params).code);
  return addItems(await getCartOwner({ ensure: true }), items);
});
