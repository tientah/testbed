import { profileSchema } from "@/lib/validators/profile";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { getProfile, updateProfile } from "@/server/services/profile.service";

export const GET = handler(async () => getProfile((await requireUser()).id));

export const PATCH = handler(async (req) => {
  const user = await requireUser();
  return updateProfile(user.id, await parseBody(req, profileSchema));
});
