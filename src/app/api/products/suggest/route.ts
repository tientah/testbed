import { handler } from "@/server/http";
import { searchSuggestions } from "@/server/services/product.service";

/** GET /api/products/suggest?q= — FE-11 */
export const GET = handler(async (req) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 100);
  return searchSuggestions(q);
});
