import { changePasswordSchema } from "@/lib/validators/profile";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { changePassword } from "@/server/services/profile.service";

export const POST = handler(async (req) => {
  const user = await requireUser();
  await changePassword(user.id, await parseBody(req, changePasswordSchema));
  return { ok: true };
});
