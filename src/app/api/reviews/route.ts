import { reviewInputSchema } from "@/lib/validators/interaction";
import { requireUser } from "@/server/auth/session";
import { handler, parseBody } from "@/server/http";
import { RATE_LIMITS, enforceRateLimit } from "@/server/rate-limit";
import { createReview } from "@/server/services/review.service";

/** POST /api/reviews — đánh giá sản phẩm đã mua (chờ duyệt) */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await enforceRateLimit(`review:${user.id}`, RATE_LIMITS.userContent);
  return createReview(user.id, await parseBody(req, reviewInputSchema));
});
