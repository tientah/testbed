import { productInputSchema } from "@/lib/validators/admin-product";
import { adminHandler } from "@/server/admin/handler";
import { invalidate } from "@/server/cache-tags";
import { parseBody } from "@/server/http";
import { deleteProducts, getProductForEdit, saveProduct } from "@/server/services/admin/product.admin";

export const GET = adminHandler<{ id: string }>("product:view", async (_req, { params }) => getProductForEdit((await params).id));

export const PATCH = adminHandler<{ id: string }>("product:manage", async (req, { params, actor }) => {
  const r = await saveProduct((await params).id, await parseBody(req, productInputSchema), actor);
  await invalidate("products");
  return r;
});

export const DELETE = adminHandler<{ id: string }>("product:manage", async (_req, { params, actor }) => {
  await deleteProducts([(await params).id], actor);
  await invalidate("products");
  return { ok: true };
});
