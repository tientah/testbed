import { adminHandler } from "@/server/admin/handler";
import { getSpecDefsForCategory } from "@/server/services/admin/product.admin";

/** GET /api/admin/products/spec-defs?categoryId= — bộ thông số áp dụng cho danh mục */
export const GET = adminHandler("product:view", async (req) => getSpecDefsForCategory(new URL(req.url).searchParams.get("categoryId") ?? ""));
