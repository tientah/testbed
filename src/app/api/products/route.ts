import { z } from "zod";
import { parseProductQuery } from "@/lib/validators/product-query";
import { handler } from "@/server/http";
import { getProductCardsByIds, listProducts } from "@/server/services/product.service";

/** GET /api/products — danh sách có lọc; hoặc ?ids=a,b,c (giữ thứ tự, dùng cho "Đã xem gần đây") */
export const GET = handler(async (req) => {
  const params = new URL(req.url).searchParams;
  const ids = params.get("ids");
  if (ids !== null) {
    const list = z.array(z.string().min(1).max(40)).max(24).parse(ids.split(",").filter(Boolean));
    return getProductCardsByIds(list);
  }
  return listProducts(parseProductQuery(params));
});
