import { z } from "zod";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseBody } from "@/server/http";
import { addItem, getCartCount } from "@/server/services/cart.service";

const schema = z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(99) });

/** POST /api/cart/items — thêm vào giỏ (cộng dồn) */
export const POST = handler(async (req) => {
  const { variantId, quantity } = await parseBody(req, schema);
  const owner = await getCartOwner({ ensure: true });
  await addItem(owner, variantId, quantity);
  return { count: await getCartCount(owner) };
});
