import { AppError } from "@/lib/errors";
import { requireUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { enforceRateLimit } from "@/server/rate-limit";
import { saveImage } from "@/server/storage";

/** POST /api/uploads — khách tải ảnh cho đánh giá / yêu cầu đổi trả */
export const POST = handler(async (req) => {
  const user = await requireUser();
  await enforceRateLimit(`upload:${user.id}`, { limit: 20, windowSec: 3600 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Thiếu file ảnh");
  return saveImage(file, form?.get("folder") === "returns" ? "returns" : "reviews");
});
