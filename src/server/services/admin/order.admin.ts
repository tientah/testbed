/** Admin: danh sách và chi tiết đơn hàng (AD-30, AD-31). */
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { nextStatuses, type OrderActor } from "@/lib/order-state";
import { normalizePhone } from "@/lib/text";
import type { ResolvedAddress } from "@/lib/validators/address";
import { db } from "@/server/db";

export type AdminOrderQuery = {
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
};

const vnDayStart = (d: string) => new Date(`${d}T00:00:00+07:00`);

export async function listAdminOrders(q: AdminOrderQuery) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = 20;
  const base: Prisma.OrderWhereInput = {};
  if (q.paymentStatus) base.paymentStatus = q.paymentStatus;
  if (q.paymentMethod) base.paymentMethod = q.paymentMethod;
  if (q.from || q.to) {
    base.createdAt = {
      ...(q.from && /^\d{4}-\d{2}-\d{2}$/.test(q.from) ? { gte: vnDayStart(q.from) } : {}),
      ...(q.to && /^\d{4}-\d{2}-\d{2}$/.test(q.to) ? { lt: new Date(vnDayStart(q.to).getTime() + 86_400_000) } : {}),
    };
  }
  if (q.q) {
    const term = q.q.trim();
    base.OR = [{ code: { contains: term.toUpperCase() } }, { email: { contains: term.toLowerCase() } }, { shippingPhone: { contains: normalizePhone(term) } }];
  }
  const where: Prisma.OrderWhereInput = { ...base, ...(q.status ? { status: q.status } : {}) };
  const [total, rows, grouped] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { items: { select: { quantity: true } } },
    }),
    db.order.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
  ]);
  return {
    items: rows.map((o) => {
      const addr = JSON.parse(o.shippingAddress) as ResolvedAddress;
      return {
        id: o.id,
        code: o.code,
        customerName: addr.fullName,
        phone: o.shippingPhone,
        email: o.email,
        province: addr.provinceName,
        status: o.status as OrderStatus,
        paymentStatus: o.paymentStatus as PaymentStatus,
        paymentMethod: o.paymentMethod as PaymentMethod,
        total: o.total,
        itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
        createdAt: o.createdAt,
      };
    }),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    counts: Object.fromEntries(grouped.map((g) => [g.status, g._count._all])) as Partial<Record<OrderStatus, number>>,
  };
}

export async function getAdminOrder(code: string, actor: OrderActor) {
  const o = await db.order.findUnique({
    where: { code },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: {
        orderBy: { id: "asc" },
        include: {
          serials: { include: { serial: { select: { id: true, serial: true } } } },
          variant: { select: { stock: true, reserved: true, product: { select: { trackSerial: true } } } },
        },
      },
      statusHistory: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true } } } },
      payments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!o) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  const status = o.status as OrderStatus;
  return {
    id: o.id,
    code: o.code,
    status,
    paymentStatus: o.paymentStatus as PaymentStatus,
    paymentMethod: o.paymentMethod as PaymentMethod,
    shippingMethod: o.shippingMethod,
    shippingAddress: JSON.parse(o.shippingAddress) as ResolvedAddress,
    email: o.email,
    user: o.user,
    subtotal: o.subtotal,
    comboDiscount: o.comboDiscount,
    voucherDiscount: o.voucherDiscount,
    voucherCode: o.voucherCode,
    shippingFee: o.shippingFee,
    total: o.total,
    depositAmount: o.depositAmount,
    vatInvoice: o.vatInvoice ? (JSON.parse(o.vatInvoice) as { companyName: string; taxCode: string; address: string }) : null,
    customerNote: o.customerNote,
    internalNote: o.internalNote,
    carrier: o.carrier,
    trackingCode: o.trackingCode,
    cancelReason: o.cancelReason,
    createdAt: o.createdAt,
    items: o.items.map((i) => ({
      id: i.id,
      variantId: i.variantId,
      productId: i.productId,
      productName: i.productName,
      variantName: i.variantName,
      sku: i.sku,
      imageUrl: i.imageUrl,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      warrantyMonths: i.warrantyMonths,
      trackSerial: i.variant?.product.trackSerial ?? false,
      stock: i.variant?.stock ?? 0,
      serials: i.serials.map((s) => s.serial),
    })),
    history: o.statusHistory.map((h) => ({ from: h.fromStatus, to: h.toStatus, note: h.note, actor: h.actor?.name ?? (h.actorId ? "—" : "Hệ thống/Khách"), at: h.createdAt })),
    payments: o.payments.map((p) => ({ id: p.id, method: p.method, amount: p.amount, status: p.status, paidAt: p.paidAt })),
    nextStatuses: nextStatuses(status, actor),
  };
}
