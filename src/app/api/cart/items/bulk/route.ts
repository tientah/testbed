import { z } from "zod";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseBody } from "@/server/http";
import { addItems } from "@/server/services/cart.service";

const schema = z.object({
  items: z.array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(99) })).min(1).max(20),
});

/** POST /api/cart/items/bulk — thêm nhiều sản phẩm; dòng lỗi được bỏ qua và báo lại */
export const POST = handler(async (req) => {
  const { items } = await parseBody(req, schema);
  return addItems(await getCartOwner({ ensure: true }), items);
});
