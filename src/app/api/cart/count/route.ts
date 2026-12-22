import { getCartOwner } from "@/server/cart/owner";
import { handler } from "@/server/http";
import { getCartCount } from "@/server/services/cart.service";

/** GET /api/cart/count — số lượng trên icon giỏ hàng (không tạo cookie mới) */
export const GET = handler(async () => ({ count: await getCartCount(await getCartOwner()) }));
