import { productInputSchema } from "@/lib/validators/admin-product";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { listAdminProducts, saveProduct } from "@/server/services/admin/product.admin";

export const GET = adminHandler("product:view", async (req) => {
  const sp = new URL(req.url).searchParams;
  const stock = sp.get("stock");
  return listAdminProducts({
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("categoryId") ?? undefined,
    brandId: sp.get("brandId") ?? undefined,
    status: sp.get("status") ?? undefined,
    stock: stock === "low" || stock === "out" ? stock : undefined,
    page: Number(sp.get("page")) || 1,
  });
});

export const POST = adminHandler("product:manage", async (req, { actor }) => {
  const r = await saveProduct(null, await parseBody(req, productInputSchema), actor);
  await invalidate("products");
  return r;
});
