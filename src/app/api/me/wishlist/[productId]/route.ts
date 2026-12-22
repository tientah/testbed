import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { toggleWishlist } from "@/server/services/review.service";

export const PUT = handler<{ productId: string }>(async (_req, { params }) => {
  const user = await requireUser();
  await toggleWishlist(user.id, (await params).productId, true);
  return { on: true };
});
export const DELETE = handler<{ productId: string }>(async (_req, { params }) => {
  const user = await requireUser();
  await toggleWishlist(user.id, (await params).productId, false);
  return { on: false };
});
