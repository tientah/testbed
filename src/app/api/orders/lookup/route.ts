import { z } from "zod";
import { AppError } from "@/lib/errors";
import { phoneSchema } from "@/lib/validators/auth";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { rememberOrderCode } from "@/server/recent-orders";
import { verifyGuestOrder } from "@/server/services/order.service";

/** POST /api/orders/lookup — mã đơn + SĐT; đúng thì cho trình duyệt này xem đơn (cookie) */
export const POST = handler(async (req) => {
  await enforceRateLimit(`lookup:ip:${getClientIp(req.headers)}`, RATE_LIMITS.lookup);
  const { code, phone } = await parseBody(req, z.object({ code: z.string().trim().toUpperCase().regex(/^SN\d{6}[A-Z0-9]{5}$/, "Mã đơn không hợp lệ"), phone: phoneSchema }));
  if (!(await verifyGuestOrder(code, phone))) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng với mã và số điện thoại này");
  await rememberOrderCode(code);
  return { code };
});
