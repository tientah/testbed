import { resetPasswordSchema } from "@/lib/validators/auth";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { resetPassword } from "@/server/services/auth-token.service";

export const POST = handler(async (req) => {
  await enforceRateLimit(`reset:ip:${getClientIp(req.headers)}`, RATE_LIMITS.forgotPassword);
  const { token, password } = await parseBody(req, resetPasswordSchema);
  await resetPassword(token, password);
  return { ok: true };
});
