/**
 * Đơn hàng — FE-32, FE-33, FE-43. Luồng: docs/03-luong-nghiep-vu.md mục 1, 2, 7.
 */
import "server-only";
import { randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { LIMITS, type OrderStatus, type PaymentMethod, type PaymentStatus } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { CUSTOMER_CANCELLABLE } from "@/lib/order-state";
import { preorderDeposit, priceOrder, type PricingResult } from "@/lib/pricing";
import type { ResolvedAddress } from "@/lib/validators/address";
import type { CheckoutInput } from "@/lib/validators/checkout";
import { db, type TxClient } from "@/server/db";
import type { CartOwner } from "./cart.service";
import { resolveLocation } from "./location.service";
import { getSetting } from "./settings.service";
import { transitionOrder } from "./order-workflow.service";
import { sendOrderEmail } from "./notify.service";
import { categoryAncestors, pricingAdjustments } from "./pricing-context";
import { onlinePaymentAvailable } from "@/server/payments";
import { consumeVoucher, resolveVoucher } from "./voucher.service";
import type { Settings } from "@/lib/settings";

const IDEMPOTENCY_WINDOW_MS = 10 * 60 * 1000;
/** Phương thức đang bật theo cài đặt */
function paymentEnabled(method: PaymentMethod, s: Settings["payment"]): boolean {
  switch (method) {
    case "COD":
      return s.cod.enabled;
    case "BANK_TRANSFER":
      return s.bankTransfer.enabled;
    case "VNPAY":
      return s.vnpay.enabled && onlinePaymentAvailable("VNPAY");
    case "MOMO":
      return s.momo.enabled && onlinePaymentAvailable("MOMO");
  }
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** SN + YYMMDD (giờ VN) + 5 ký tự: SN261210A7K3Q */
export function generateOrderCode(now = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const ymd = vn.toISOString().slice(2, 10).replace(/-/g, "");
  const rand = Array.from({ length: 5 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `SN${ymd}${rand}`;
}

// ───────────────────────── Tạo đơn ─────────────────────────

export type CreateOrderContext = {
  owner: CartOwner;
  user: { id: string; email: string } | null;
};

export type CreateOrderResult = { orderCode: string; total: number; reused: boolean };

export async function createOrder(input: CheckoutInput, ctx: CreateOrderContext): Promise<CreateOrderResult> {
  // 1. Gửi lại cùng idempotencyKey → trả về đơn đã tạo
  const prior = await db.idempotencyKey.findUnique({ where: { key: input.idempotencyKey } });
  if (prior && Date.now() - prior.createdAt.getTime() < IDEMPOTENCY_WINDOW_MS) {
    const order = await db.order.findUnique({ where: { id: prior.orderId }, select: { code: true, total: true } });
    if (order) return { orderCode: order.code, total: order.total, reused: true };
  }

  // 2. Người nhận
  const email = ctx.user?.email ?? input.email;
  if (!email) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập email để nhận thông tin đơn hàng", { field: "email" });
  const address = await resolveShippingAddress(input, ctx.user?.id);

  // 3. Cài đặt + thanh toán
  const [orderSettings, shippingSettings, paymentSettings, ancestors] = await Promise.all([
    getSetting("order"),
    getSetting("shipping"),
    getSetting("payment"),
    categoryAncestors(),
  ]);
  if (!paymentEnabled(input.paymentMethod, paymentSettings)) {
    throw new AppError("VALIDATION_ERROR", "Phương thức thanh toán này đang tạm ngưng", { field: "paymentMethod" });
  }

  // 4. Sản phẩm được chọn trong giỏ
  const cart = await db.cart.findUnique({
    where: "userId" in ctx.owner ? { userId: ctx.owner.userId } : { sessionId: ctx.owner.sessionId },
    include: {
      items: {
        where: { selected: true },
        include: {
          variant: {
            include: {
              product: {
                include: { images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 } },
              },
            },
          },
        },
      },
    },
  });
  const items = cart?.items ?? [];
  if (!items.length) throw new AppError("VALIDATION_ERROR", "Chưa có sản phẩm nào được chọn để đặt hàng");

  for (const it of items) {
    const p = it.variant.product;
    if (!it.variant.isActive || p.status !== "ACTIVE" || p.deletedAt) {
      throw new AppError("OUT_OF_STOCK", `"${p.name}" không còn kinh doanh, vui lòng bỏ khỏi giỏ hàng`, [
        { variantId: it.variantId, available: 0 },
      ]);
    }
    if (it.quantity > orderSettings.maxQtyPerVariant) {
      throw new AppError("VALIDATION_ERROR", `Mỗi sản phẩm chỉ mua tối đa ${orderSettings.maxQtyPerVariant} chiếc trong một đơn`);
    }
  }

  // Đơn đặt trước: chỉ 1 sản phẩm, cọc online (docs/03 mục 8)
  const isPreorder = items.some((it) => it.variant.product.preorder);
  if (isPreorder) {
    if (items.length > 1) throw new AppError("VALIDATION_ERROR", "Đơn đặt trước chỉ gồm một sản phẩm — vui lòng bỏ chọn sản phẩm khác trong giỏ");
    if (input.paymentMethod !== "VNPAY" && input.paymentMethod !== "MOMO") {
      throw new AppError("VALIDATION_ERROR", "Đơn đặt trước cần thanh toán cọc qua VNPay hoặc MoMo", { field: "paymentMethod" });
    }
  }

  // 5. Tính lại tiền ở server — không tin số liệu từ client
  const adj = await pricingAdjustments(items.map((it) => ({ variantId: it.variantId, productId: it.variant.productId, basePrice: it.variant.price, quantity: it.quantity })));
  const unitPriceOf = (it: (typeof items)[number]) => adj.get(it.variantId)?.unitPrice ?? it.variant.price;
  const voucher = input.voucherCode ? await resolveVoucher(input.voucherCode, { userId: ctx.user?.id, phone: address.phone }) : null;
  const pricing = priceOrder({
    lines: items.map((it) => ({
      key: it.variantId,
      unitPrice: unitPriceOf(it),
      quantity: it.quantity,
      isSale: adj.get(it.variantId)?.isSale ?? false,
      comboDiscount: adj.get(it.variantId)?.comboDiscount ?? 0,
      productId: it.variant.productId,
      categoryIds: ancestors.get(it.variant.product.categoryId) ?? [it.variant.product.categoryId],
    })),
    shipping: { settings: shippingSettings, provinceCode: address.provinceCode, method: input.shippingMethod },
    voucher: voucher?.rule,
  });
  if (pricing.voucherError) throw new AppError("VOUCHER_INVALID", pricing.voucherError, { field: "voucherCode" });
  if (pricing.total !== input.expectedTotal) {
    throw new AppError("PRICE_CHANGED", "Giá hoặc phí vận chuyển đã thay đổi, vui lòng kiểm tra lại đơn hàng", { summary: pricing });
  }
  if (input.paymentMethod === "COD" && pricing.total > paymentSettings.cod.maxOrderAmount) {
    throw new AppError("VALIDATION_ERROR", "Đơn hàng vượt hạn mức thanh toán khi nhận hàng, vui lòng chọn phương thức khác", {
      field: "paymentMethod",
    });
  }

  // 6. Transaction: giữ hàng → tạo đơn → xóa khỏi giỏ
  const order = await db.$transaction(async (tx) => {
    const shortages: { variantId: string; name: string; available: number }[] = [];
    for (const it of isPreorder ? [] : items) {
      const affected = await tx.$executeRaw`
        UPDATE ProductVariant SET reserved = reserved + ${it.quantity}, updatedAt = CURRENT_TIMESTAMP
        WHERE id = ${it.variantId} AND isActive = 1 AND (stock - reserved) >= ${it.quantity}`;
      if (affected === 0) {
        const v = await tx.productVariant.findUnique({ where: { id: it.variantId }, select: { stock: true, reserved: true } });
        shortages.push({ variantId: it.variantId, name: `${it.variant.product.name} (${it.variant.name})`, available: Math.max(0, (v?.stock ?? 0) - (v?.reserved ?? 0)) });
      }
    }
    if (shortages.length) {
      throw new AppError("OUT_OF_STOCK", `Không đủ hàng: ${shortages.map((s) => s.name).join(", ")}`, shortages);
    }

    // Suất flash sale: tăng có điều kiện, hết suất giữa chừng → báo đổi giá
    for (const it of items) {
      const fsId = adj.get(it.variantId)?.flashSaleItemId;
      if (!fsId) continue;
      const ok = await tx.$executeRaw`UPDATE FlashSaleItem SET soldCount = soldCount + ${it.quantity} WHERE id = ${fsId} AND soldCount + ${it.quantity} <= quota`;
      if (!ok) throw new AppError("PRICE_CHANGED", "Suất flash sale vừa hết, giá sản phẩm đã thay đổi — vui lòng kiểm tra lại");
    }

    const code = await uniqueOrderCode(tx);
    const created = await tx.order.create({
      data: {
        code,
        type: isPreorder ? "PREORDER" : "NORMAL",
        depositAmount: isPreorder ? preorderDeposit(pricing.total, items[0].quantity, items[0].variant.product.preorderDepositType, items[0].variant.product.preorderDepositValue) : null,
        userId: ctx.user?.id ?? null,
        email,
        status: "PENDING",
        paymentStatus: "UNPAID",
        paymentMethod: input.paymentMethod,
        shippingMethod: input.shippingMethod,
        shippingAddress: JSON.stringify(address),
        shippingPhone: address.phone,
        subtotal: pricing.subtotal,
        comboDiscount: pricing.comboDiscount,
        voucherDiscount: pricing.voucherDiscount,
        voucherId: voucher?.id ?? null,
        voucherCode: voucher?.rule.code ?? null,
        shippingFee: pricing.shippingFee,
        total: pricing.total,
        paymentDueAt: input.paymentMethod === "COD" ? null : new Date(Date.now() + (isPreorder ? 24 : orderSettings.paymentTimeoutHours) * 3600_000),
        vatInvoice: input.vatInvoice ? JSON.stringify(input.vatInvoice) : null,
        customerNote: input.note || null,
        idempotencyKey: input.idempotencyKey,
        items: {
          create: items.map((it, i) => ({
            variantId: it.variantId,
            productId: it.variant.productId,
            productName: it.variant.product.name,
            variantName: it.variant.name,
            sku: it.variant.sku,
            imageUrl: it.variant.imageUrl ?? it.variant.product.images[0]?.url ?? null,
            unitPrice: unitPriceOf(it),
            quantity: it.quantity,
            flashSaleItemId: adj.get(it.variantId)?.flashSaleItemId ?? null,
            lineTotal: pricing.lines[i].lineTotal,
            discountAllocated: pricing.lines[i].discountAllocated,
            warrantyMonths: it.variant.product.warrantyMonths,
          })),
        },
        statusHistory: { create: { toStatus: "PENDING", actorId: ctx.user?.id ?? null, note: "Đặt hàng thành công" } },
      },
      select: { id: true, code: true, total: true },
    });

    if (voucher) {
      await consumeVoucher(tx, voucher, { orderId: created.id, userId: ctx.user?.id ?? null, phone: address.phone, discount: pricing.voucherDiscount });
    }
    await tx.idempotencyKey.upsert({
      where: { key: input.idempotencyKey },
      create: { key: input.idempotencyKey, orderId: created.id },
      update: { orderId: created.id, createdAt: new Date() },
    });
    await tx.cartItem.deleteMany({ where: { id: { in: items.map((it) => it.id) } } });
    return created;
  });

  void sendOrderEmail(order.code, "PLACED");
  return { orderCode: order.code, total: order.total, reused: false };
}

async function uniqueOrderCode(tx: TxClient): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = generateOrderCode();
    if (!(await tx.order.findUnique({ where: { code }, select: { id: true } }))) return code;
  }
  throw new Error("Không tạo được mã đơn hàng duy nhất");
}

async function resolveShippingAddress(input: CheckoutInput, userId: string | undefined): Promise<ResolvedAddress> {
  if (input.addressId) {
    if (!userId) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập địa chỉ nhận hàng", { field: "shippingAddress" });
    const a = await db.address.findFirst({ where: { id: input.addressId, userId } });
    if (!a) throw new AppError("VALIDATION_ERROR", "Địa chỉ đã chọn không tồn tại", { field: "addressId" });
    return {
      fullName: a.fullName,
      phone: a.phone,
      provinceCode: a.provinceCode,
      provinceName: a.provinceName,
      wardCode: a.wardCode,
      wardName: a.wardName,
      street: a.street,
    };
  }
  const s = input.shippingAddress!;
  const loc = resolveLocation(s.provinceCode, s.wardCode);
  return { ...s, ...loc };
}

// ───────────────────────── Xem đơn ─────────────────────────

export type OrderListItem = {
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: number;
  itemCount: number;
  createdAt: Date;
  preview: { productName: string; variantName: string; imageUrl: string | null; quantity: number }[];
  canCancel: boolean;
};

export async function listMyOrders(
  userId: string,
  opts: { status?: OrderStatus; page?: number; pageSize?: number } = {},
): Promise<{ items: OrderListItem[]; total: number; page: number; totalPages: number; counts: Partial<Record<OrderStatus, number>> }> {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(LIMITS.maxPageSize, opts.pageSize ?? 10);
  const where: Prisma.OrderWhereInput = { userId, ...(opts.status ? { status: opts.status } : {}) };

  const [total, rows, grouped] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { items: { select: { productName: true, variantName: true, imageUrl: true, quantity: true } } },
    }),
    db.order.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
  ]);

  return {
    items: rows.map((o) => ({
      code: o.code,
      status: o.status as OrderStatus,
      paymentStatus: o.paymentStatus as PaymentStatus,
      total: o.total,
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      createdAt: o.createdAt,
      preview: o.items.slice(0, 3),
      canCancel: CUSTOMER_CANCELLABLE.includes(o.status as OrderStatus),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    counts: Object.fromEntries(grouped.map((g) => [g.status, g._count._all])),
  };
}

export type OrderDetailView = Awaited<ReturnType<typeof loadOrderDetail>> & {};

async function loadOrderDetail(where: Prisma.OrderWhereUniqueInput) {
  const o = await db.order.findUnique({
    where,
    include: {
      items: { orderBy: { id: "asc" }, include: { serials: { include: { serial: { select: { serial: true } } } } } },
      statusHistory: { orderBy: { createdAt: "asc" }, select: { toStatus: true, note: true, createdAt: true } },
    },
  });
  if (!o) return null;
  return {
    id: o.id,
    code: o.code,
    userId: o.userId,
    email: o.email,
    status: o.status as OrderStatus,
    paymentStatus: o.paymentStatus as PaymentStatus,
    paymentMethod: o.paymentMethod as PaymentMethod,
    shippingMethod: o.shippingMethod,
    shippingAddress: JSON.parse(o.shippingAddress) as ResolvedAddress,
    subtotal: o.subtotal,
    comboDiscount: o.comboDiscount,
    voucherDiscount: o.voucherDiscount,
    shippingFee: o.shippingFee,
    total: o.total,
    vatInvoice: o.vatInvoice ? (JSON.parse(o.vatInvoice) as { companyName: string; taxCode: string; address: string }) : null,
    customerNote: o.customerNote,
    cancelReason: o.cancelReason,
    carrier: o.carrier,
    trackingCode: o.trackingCode,
    voucherCode: o.voucherCode,
    type: o.type,
    paymentDueAt: o.paymentDueAt,
    deliveredAt: o.deliveredAt,
    depositAmount: o.depositAmount,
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
      returnedQuantity: i.returnedQuantity,
      discountAllocated: i.discountAllocated,
      serials: i.serials.map((s) => s.serial.serial),
    })),
    history: o.statusHistory.map((h) => ({ status: h.toStatus as OrderStatus, note: h.note, at: h.createdAt })),
    canCancel: CUSTOMER_CANCELLABLE.includes(o.status as OrderStatus),
  };
}

/** Đơn của chính khách hàng — không phải của mình thì coi như không tồn tại */
export async function getMyOrder(userId: string, code: string) {
  const o = await loadOrderDetail({ code });
  if (!o || o.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  return o;
}

/**
 * Trang "Đặt hàng thành công": chủ đơn, hoặc trình duyệt vừa đặt đơn đó (cookie recentOrders).
 */
export async function getOrderForViewer(code: string, viewer: { userId?: string; recentCodes: string[] }) {
  const o = await loadOrderDetail({ code });
  if (!o) return null;
  const isOwner = !!viewer.userId && o.userId === viewer.userId;
  if (!isOwner && !viewer.recentCodes.includes(code)) return null;
  return o;
}

// ───────────────────────── Hủy đơn ─────────────────────────

export async function cancelMyOrder(userId: string, code: string, reason: string) {
  const o = await db.order.findUnique({ where: { code }, select: { id: true, userId: true } });
  if (!o || o.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  await transitionOrder(o.id, { to: "CANCELLED", reason }, { actor: { type: "CUSTOMER" }, userId });
}

/** "Mua lại": danh sách biến thể + số lượng của đơn cũ */
export async function getReorderItems(userId: string, code: string) {
  const o = await db.order.findUnique({ where: { code }, include: { items: true } });
  if (!o || o.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  return o.items.filter((i) => i.variantId).map((i) => ({ variantId: i.variantId!, quantity: i.quantity }));
}

export type { PricingResult };

// ───────────────────────── Tra cứu đơn không cần đăng nhập (FE-34) ─────────────────────────

/** Đúng mã đơn + số điện thoại nhận hàng → true. Không phân biệt "sai mã" và "sai SĐT" để tránh dò. */
export async function verifyGuestOrder(code: string, phone: string): Promise<boolean> {
  const o = await db.order.findUnique({ where: { code: code.trim().toUpperCase() }, select: { shippingPhone: true } });
  return !!o && o.shippingPhone === phone;
}
