import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { enforceRateLimit } from "@/server/rate-limit";
import { sendVerificationEmail } from "@/server/services/auth-token.service";

export const POST = handler(async () => {
  const user = await requireUser();
  await enforceRateLimit(`verify-mail:${user.id}`, { limit: 3, windowSec: 3600 });
  await sendVerificationEmail(user.id);
  return { sent: true };
});
