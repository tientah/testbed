import { contactSchema } from "@/lib/validators/content";
import { getClientIp, handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { createContact } from "@/server/services/admin/page.admin";

export const POST = handler(async (req) => {
  await enforceRateLimit(`contact:${getClientIp(req.headers)}`, RATE_LIMITS.userContent);
  const input = await parseBody(req, contactSchema);
  await createContact(input);
  return { ok: true };
});
