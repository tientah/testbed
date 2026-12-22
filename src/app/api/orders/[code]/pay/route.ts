import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/server/auth/session";
import { getClientIp, handler } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { getRecentOrderCodes } from "@/server/recent-orders";
import { startOnlinePayment } from "@/server/services/payment.service";
import { getOrderForViewer } from "@/server/services/order.service";

/** POST /api/orders/[code]/pay — tạo giao dịch VNPay/MoMo (thanh toán lần đầu hoặc thanh toán lại) */
export const POST = handler<{ code: string }>(async (req, { params }) => {
  const { code } = await params;
  const ip = getClientIp(req.headers);
  await enforceRateLimit(`pay:${ip}`, RATE_LIMITS.checkout);
  const [user, recentCodes] = await Promise.all([getCurrentUser(), getRecentOrderCodes()]);
  if (!(await getOrderForViewer(code, { userId: user?.id, recentCodes }))) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  return startOnlinePayment(code, ip);
});
