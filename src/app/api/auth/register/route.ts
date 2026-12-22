import { headers } from "next/headers";
import { registerSchema } from "@/lib/validators/auth";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { registerCustomer } from "@/server/services/auth.service";

/** POST /api/auth/register — FE-40 */
export const POST = handler(async (req) => {
  await enforceRateLimit(`register:ip:${getClientIp(await headers())}`, RATE_LIMITS.register);
  const input = await parseBody(req, registerSchema);
  return registerCustomer(input);
});
