import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { cancelMyReturn } from "@/server/services/return.service";

export const POST = handler<{ code: string }>(async (_req, { params }) => {
  await cancelMyReturn((await requireUser()).id, (await params).code);
  return { ok: true };
});
