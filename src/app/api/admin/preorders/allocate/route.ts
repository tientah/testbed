import { z } from "zod";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { allocatePreorders } from "@/server/services/order-workflow.service";

/** Hàng về → giữ hàng cho các đơn đặt trước đã cọc, theo thứ tự đặt */
export const POST = adminHandler("order:manage", async (req, { actor }) => allocatePreorders((await parseBody(req, z.object({ variantId: z.string().min(1) }))).variantId, actor));
