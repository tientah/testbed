/** Thông báo cho khách: email (FE-60) + thông báo trên web (FE-61). */
import "server-only";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { db } from "@/server/db";
import { queueMail } from "@/server/mailer";
import { orderMail } from "@/server/mail-templates";
import { getSetting } from "./settings.service";

async function buildOrderMail(code: string, event: "PLACED" | "STATUS" | "PAID") {
  const o = await db.order.findUnique({ where: { code }, include: { items: true } });
  if (!o) return null;
  const addr = JSON.parse(o.shippingAddress) as { fullName: string };
  const bank = o.paymentMethod === "BANK_TRANSFER" ? (await getSetting("payment")).bankTransfer : null;
  return orderMail(
    {
      code: o.code,
      email: o.email,
      name: addr.fullName,
      status: o.status,
      statusLabel: ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status,
      total: o.total,
      createdAt: o.createdAt,
      paymentMethod: o.paymentMethod,
      items: o.items,
      trackingCode: o.trackingCode,
      carrier: o.carrier,
      cancelReason: o.cancelReason,
      bank,
    },
    event,
  );
}

/** Gửi email về đơn hàng ở nền (không chặn, không ném lỗi) */
export function sendOrderEmail(code: string, event: "PLACED" | "STATUS" | "PAID" = "STATUS"): void {
  queueMail(buildOrderMail(code, event));
}

export async function notifyOrderStatus(orderCode: string): Promise<void> {
  sendOrderEmail(orderCode, "STATUS");
}

/** Thông báo trên web cho một người dùng */
export async function notifyUser(userId: string | null | undefined, n: { type: string; title: string; body: string; link?: string }) {
  if (!userId) return;
  await db.notification.create({ data: { userId, ...n } }).catch((e) => console.error("[notify]", e));
}
