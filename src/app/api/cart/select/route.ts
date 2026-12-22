import { z } from "zod";
import { getCartOwner } from "@/server/cart/owner";
import { handler, parseBody } from "@/server/http";
import { getCartView, setAllSelected } from "@/server/services/cart.service";

/** POST /api/cart/select — chọn / bỏ chọn tất cả */
export const POST = handler(async (req) => {
  const { selected } = await parseBody(req, z.object({ selected: z.boolean() }));
  const owner = await getCartOwner({ ensure: true });
  await setAllSelected(owner, selected);
  return getCartView(owner);
});
