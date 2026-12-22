import { questionInputSchema } from "@/lib/validators/interaction";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { askQuestion } from "@/server/services/review.service";

export const POST = handler(async (req) => {
  const user = await requireUser();
  await enforceRateLimit(`question:${user.id}`, RATE_LIMITS.userContent);
  return askQuestion(user.id, await parseBody(req, questionInputSchema));
});
