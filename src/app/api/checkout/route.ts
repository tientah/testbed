import { checkoutSchema } from "@/lib/validators/checkout";
import { getCurrentUser } from "@/server/auth/session";
import { getCartOwner } from "@/server/cart/owner";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { rememberOrderCode } from "@/server/recent-orders";
import { createOrder } from "@/server/services/order.service";
import { startOnlinePayment } from "@/server/services/payment.service";

/** POST /api/checkout — FE-32 */
export const POST = handler(async (req) => {
  const input = await parseBody(req, checkoutSchema);
  const [owner, user] = await Promise.all([getCartOwner({ ensure: true }), getCurrentUser()]);
  await enforceRateLimit(`checkout:${"userId" in owner ? owner.userId : owner.sessionId}`, RATE_LIMITS.checkout);

  const result = await createOrder(input, { owner, user: user ? { id: user.id, email: user.email } : null });
  await rememberOrderCode(result.orderCode);
  // VNPay/MoMo: tạo giao dịch ngay để chuyển khách sang cổng
  let paymentUrl: string | null = null;
  if (input.paymentMethod === "VNPAY" || input.paymentMethod === "MOMO") {
    paymentUrl = await startOnlinePayment(result.orderCode, getClientIp(req.headers))
      .then((r) => r.url)
      .catch((e) => {
        console.error("[checkout] không tạo được giao dịch:", e);
        return null; // Trang đơn hàng có nút "Thanh toán lại"
      });
  }
  return { orderCode: result.orderCode, paymentUrl };
});
