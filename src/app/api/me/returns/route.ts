import { returnRequestSchema } from "@/lib/validators/returns";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { createReturnRequest, listMyReturns } from "@/server/services/return.service";

export const GET = handler(async () => listMyReturns((await requireUser()).id));
export const POST = handler(async (req) => {
  const user = await requireUser();
  await enforceRateLimit(`return:${user.id}`, RATE_LIMITS.userContent);
  return createReturnRequest(user.id, await parseBody(req, returnRequestSchema));
});
