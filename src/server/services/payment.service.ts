/**
 * Thanh toán online — docs/03 mục 3.
 * IPN là nguồn sự thật duy nhất; xử lý idempotent theo Payment.id; mỗi lần thanh toán là một bản ghi Payment.
 */
import "server-only";
import { env } from "@/env";
import { AppError } from "@/lib/errors";
import { db } from "@/server/db";
import { allowPaymentSimulation, getProvider } from "@/server/payments";
import type { GatewayResult } from "@/server/payments/types";
import { notifyUser, sendOrderEmail } from "./notify.service";

const ONLINE = ["VNPAY", "MOMO"];

/** Số tiền cần thanh toán online: tiền cọc (pre-order) hoặc tổng đơn */
export const amountDue = (o: { total: number; depositAmount: number | null }) => o.depositAmount ?? o.total;

/** Tạo giao dịch mới và trả về URL chuyển khách sang cổng (hoặc trang giả lập khi dev) */
export async function startOnlinePayment(code: string, ip: string): Promise<{ url: string }> {
  const o = await db.order.findUnique({ where: { code } });
  if (!o) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  if (!ONLINE.includes(o.paymentMethod)) throw new AppError("VALIDATION_ERROR", "Đơn hàng không dùng thanh toán online");
  if (o.status !== "PENDING") throw new AppError("INVALID_TRANSITION", "Đơn hàng không còn chờ thanh toán");
  if (o.paymentStatus === "PAID") throw new AppError("CONFLICT", "Đơn hàng đã được thanh toán");
  if (o.paymentDueAt && o.paymentDueAt < new Date()) throw new AppError("INVALID_TRANSITION", "Đơn hàng đã quá hạn thanh toán");

  const provider = getProvider(o.paymentMethod);
  if (!provider && !allowPaymentSimulation()) throw new AppError("VALIDATION_ERROR", "Cổng thanh toán chưa được cấu hình");

  const payment = await db.payment.create({ data: { orderId: o.id, method: o.paymentMethod, amount: amountDue(o), status: "PENDING" } });
  if (!provider) return { url: `/thanh-toan/gia-lap/${payment.id}` };

  const base = env.APP_URL;
  const slug = o.paymentMethod.toLowerCase();
  const url = await provider.createPaymentUrl({
    paymentId: payment.id,
    orderCode: o.code,
    amount: payment.amount,
    ip: ip === "unknown" ? "127.0.0.1" : ip,
    returnUrl: `${base}/api/payments/${slug}/return`,
    ipnUrl: `${base}/api/payments/${slug}/ipn`,
  });
  return { url };
}

export type ApplyResult = "OK" | "NOT_FOUND" | "ALREADY" | "AMOUNT_MISMATCH";

/** Ghi nhận kết quả từ cổng (IPN hoặc giả lập). Gọi lại nhiều lần an toàn. */
export async function applyGatewayResult(r: GatewayResult): Promise<{ result: ApplyResult; orderCode?: string }> {
  const out = await db.$transaction(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: r.paymentId }, include: { order: true } });
    if (!p) return { result: "NOT_FOUND" as const };
    if (p.status !== "PENDING") return { result: "ALREADY" as const, orderCode: p.order.code };
    if (p.amount !== r.amount) {
      console.warn(`[payment] số tiền không khớp: payment ${p.id} cần ${p.amount}, cổng báo ${r.amount}`);
      return { result: "AMOUNT_MISMATCH" as const, orderCode: p.order.code };
    }
    // Cập nhật có điều kiện để hai IPN đồng thời không cùng xử lý
    const claimed = await tx.payment.updateMany({
      where: { id: p.id, status: "PENDING" },
      data: { status: r.success ? "SUCCESS" : "FAILED", providerTxnId: r.providerTxnId, rawResponse: JSON.stringify(r.raw).slice(0, 10_000), paidAt: r.success ? new Date() : null },
    });
    if (claimed.count === 0) return { result: "ALREADY" as const, orderCode: p.order.code };

    const o = p.order;
    if (r.success) {
      const lateNote = o.status === "CANCELLED" ? `[${new Date().toLocaleString("vi-VN")}] Nhận thanh toán sau khi đơn đã hủy — cần hoàn tiền ${p.amount}đ` : null;
      await tx.order.update({
        where: { id: o.id },
        data: {
          paymentStatus: "PAID",
          ...(lateNote ? { internalNote: [o.internalNote, lateNote].filter(Boolean).join("\n") } : {}),
        },
      });
    } else if (o.paymentStatus === "UNPAID") {
      await tx.order.update({ where: { id: o.id }, data: { paymentStatus: "FAILED" } });
    }
    return { result: "OK" as const, orderCode: o.code, success: r.success, userId: o.userId };
  });

  if (out.result === "OK" && "success" in out && out.success && out.orderCode) {
    sendOrderEmail(out.orderCode, "PAID");
    await notifyUser(out.userId, { type: "ORDER", title: `Đơn hàng ${out.orderCode}`, body: "Đã nhận thanh toán. Cảm ơn bạn!", link: `/tai-khoan/don-hang/${out.orderCode}` });
  }
  return { result: out.result, orderCode: out.orderCode };
}

/** Mã đơn của một giao dịch (trang return chỉ dùng để điều hướng, không tin kết quả trên URL) */
export async function orderCodeOfPayment(paymentId: string | undefined | null): Promise<string | null> {
  if (!paymentId) return null;
  const p = await db.payment.findUnique({ where: { id: paymentId }, select: { order: { select: { code: true } } } });
  return p?.order.code ?? null;
}

/** Đơn quá hạn thanh toán → hủy (job định kỳ, docs/03 mục 2.3) */
export async function expireUnpaidOrders(now = new Date()): Promise<string[]> {
  const { transitionOrder } = await import("./order-workflow.service");
  const due = await db.order.findMany({
    where: { status: "PENDING", paymentMethod: { not: "COD" }, paymentStatus: { in: ["UNPAID", "FAILED"] }, paymentDueAt: { lt: now } },
    select: { id: true, code: true },
    take: 200,
  });
  const cancelled: string[] = [];
  for (const o of due) {
    try {
      await transitionOrder(o.id, { to: "CANCELLED", reason: "Quá hạn thanh toán" }, { actor: { type: "SYSTEM" }, userId: null });
      cancelled.push(o.code);
      sendOrderEmail(o.code, "STATUS");
    } catch (e) {
      console.error(`[cron] không hủy được đơn ${o.code}:`, e);
    }
  }
  return cancelled;
}

/** Dữ liệu cho khối thanh toán trên trang đơn hàng */
export async function paymentPanelData(o: {
  code: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  depositAmount: number | null;
  paymentDueAt: Date | null;
}) {
  const { getSetting } = await import("./settings.service");
  const bank = o.paymentMethod === "BANK_TRANSFER" ? (await getSetting("payment")).bankTransfer : null;
  return { ...o, amountDue: amountDue(o), bank };
}
