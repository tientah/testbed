import { z } from "zod";
import { AppError } from "@/lib/errors";
import { db } from "@/server/db";
import { handler, parseBody } from "@/server/http";
import { allowPaymentSimulation } from "@/server/payments";
import { applyGatewayResult } from "@/server/services/payment.service";

/** POST /api/payments/simulate — giả lập IPN thành công/thất bại. CHỈ khi NODE_ENV !== production (docs/03 mục 3). */
export const POST = handler(async (req) => {
  if (!allowPaymentSimulation()) throw new AppError("NOT_FOUND", "Không tồn tại");
  const { paymentId, success } = await parseBody(req, z.object({ paymentId: z.string().min(1), success: z.boolean() }));
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw new AppError("NOT_FOUND", "Không tìm thấy giao dịch");
  return applyGatewayResult({ paymentId, amount: p.amount, success, providerTxnId: `SIM-${paymentId}`, raw: { simulated: true, success } });
});
