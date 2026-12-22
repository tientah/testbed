import { forgotPasswordSchema } from "@/lib/validators/auth";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { requestPasswordReset } from "@/server/services/auth-token.service";

/** POST /api/auth/forgot-password — luôn trả về thành công (không lộ email đã đăng ký) */
export const POST = handler(async (req) => {
  const { email } = await parseBody(req, forgotPasswordSchema);
  await enforceRateLimit(`forgot:ip:${getClientIp(req.headers)}`, RATE_LIMITS.forgotPassword);
  await enforceRateLimit(`forgot:email:${email}`, { limit: 3, windowSec: 3600 });
  await requestPasswordReset(email);
  return { sent: true };
});
