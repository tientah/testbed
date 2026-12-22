import { returnReceiveSchema } from "@/lib/validators/returns";
import { adminHandler } from "@/server/admin/handler";
import { parseBody } from "@/server/http";
import { receiveReturn } from "@/server/services/return.service";

/** Kho nhận hàng trả: thủ kho (return:receive) hoặc quản lý đổi trả */
export const POST = adminHandler<{ id: string }>(["return:receive", "return:manage"], async (req, { params, actor }) => {
  await receiveReturn((await params).id, (await parseBody(req, returnReceiveSchema)).items, actor);
  return { ok: true };
});
