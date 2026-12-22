import { getCurrentUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { wishlistIds } from "@/server/services/review.service";

/** GET /api/me/wishlist — id sản phẩm yêu thích (chưa đăng nhập → rỗng) */
export const GET = handler(async () => {
  const user = await getCurrentUser();
  return user ? wishlistIds(user.id) : [];
});
