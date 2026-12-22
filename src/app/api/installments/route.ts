import { installmentRequestSchema } from "@/lib/validators/installment";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { createInstallmentRequest } from "@/server/services/installment.service";

export const POST = handler(async (req) => {
  await enforceRateLimit(`installment:${getClientIp(req.headers)}`, RATE_LIMITS.userContent);
  return createInstallmentRequest(await parseBody(req, installmentRequestSchema));
});
