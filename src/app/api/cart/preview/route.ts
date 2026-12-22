import { cartPreviewSchema } from "@/lib/validators/checkout";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseBody } from "@/server/http";
import { getCartView } from "@/server/services/cart.service";

/** POST /api/cart/preview — bảng tính tiền theo địa chỉ + phương thức giao */
export const POST = handler(async (req) => {
  const body = await parseBody(req, cartPreviewSchema);
  return getCartView(await getCartOwner({ ensure: true }), { provinceCode: body.provinceCode, method: body.shippingMethod, voucherCode: body.voucherCode, phone: body.phone });
});
