import { cartPreviewSchema } from "@/lib/validators/checkout";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseQuery } from "@/server/http";
import { getCartView } from "@/server/services/cart.service";

/** GET /api/cart?provinceCode=&shippingMethod= — giỏ đã tính giá, kèm cảnh báo */
export const GET = handler(async (req) => {
  const q = parseQuery(req, cartPreviewSchema);
  return getCartView(await getCartOwner({ ensure: true }), { provinceCode: q.provinceCode, method: q.shippingMethod });
});
