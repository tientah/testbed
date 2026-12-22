/** Đổi trả — FE-45 (khách), AD-33 (admin). docs/03 mục 5. */
import "server-only";
import { AppError } from "@/lib/errors";
import { OPEN_RETURN_STATUSES, RETURN_STATUS_LABELS, refundForLine } from "@/lib/return-state";
import type { ReturnRequestInput } from "@/lib/validators/returns";
import { audit, type Actor } from "@/server/audit";
import { dailyCode } from "@/server/codes";
import { db, type TxClient } from "@/server/db";
import { queueMail } from "@/server/mailer";
import { simpleMail } from "@/server/mail-templates";
import { generateOrderCode } from "./order.service";
import { notifyUser } from "./notify.service";
import { getSetting } from "./settings.service";

const DAY = 86_400_000;

/** Các dòng còn trả được của một đơn (đã trừ phần đã trả và phần đang có yêu cầu mở) */
export async function returnableItems(userId: string, code: string) {
  const o = await db.order.findUnique({
    where: { code },
    include: {
      items: { include: { serials: { include: { serial: { select: { id: true, serial: true, status: true } } } }, returnItems: { include: { returnRequest: { select: { status: true } } } } } },
    },
  });
  if (!o || o.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  const { returnWindowDays } = await getSetting("order");
  const deadline = o.deliveredAt ? new Date(o.deliveredAt.getTime() + returnWindowDays * DAY) : null;
  const eligible = o.status === "COMPLETED" && o.type !== "EXCHANGE" && !!deadline && deadline >= new Date();
  return {
    order: { id: o.id, code: o.code, deliveredAt: o.deliveredAt, deadline, eligible, status: o.status },
    items: o.items.map((it) => {
      const open = it.returnItems.filter((r) => OPEN_RETURN_STATUSES.includes(r.returnRequest.status));
      const lockedSerials = new Set(open.map((r) => r.serialId).filter(Boolean));
      const remaining = it.quantity - it.returnedQuantity - open.reduce((n, r) => n + r.quantity, 0);
      return {
        id: it.id,
        productName: it.productName,
        variantName: it.variantName,
        imageUrl: it.imageUrl,
        unitPrice: it.unitPrice,
        quantity: it.quantity,
        remaining: Math.max(0, remaining),
        serials: it.serials.filter((s) => s.serial.status === "SOLD" && !lockedSerials.has(s.serial.id)).map((s) => ({ id: s.serial.id, serial: s.serial.serial })),
        trackSerial: it.serials.length > 0,
        refundPerUnit: refundForLine(it, 1),
      };
    }),
  };
}

export async function createReturnRequest(userId: string, input: ReturnRequestInput) {
  const r = await returnableItems(userId, input.orderCode);
  if (!r.order.eligible) throw new AppError("VALIDATION_ERROR", "Đơn hàng không còn trong thời hạn đổi trả");
  const lines: { orderItemId: string; quantity: number; serialId: string | null }[] = [];
  for (const req of input.items) {
    const it = r.items.find((i) => i.id === req.orderItemId);
    if (!it) throw new AppError("VALIDATION_ERROR", "Sản phẩm không thuộc đơn hàng");
    if (it.trackSerial) {
      const ids = [...new Set(req.serialIds ?? [])];
      if (ids.length === 0 || ids.some((id) => !it.serials.some((s) => s.id === id))) throw new AppError("VALIDATION_ERROR", `Chọn đúng serial/IMEI cần trả của "${it.productName}"`);
      for (const id of ids) lines.push({ orderItemId: it.id, quantity: 1, serialId: id });
    } else {
      if (req.quantity > it.remaining) throw new AppError("VALIDATION_ERROR", `"${it.productName}" chỉ còn trả được ${it.remaining}`);
      lines.push({ orderItemId: it.id, quantity: req.quantity, serialId: null });
    }
  }
  const code = await dailyCode(
    "DT",
    async (p) => (await db.returnRequest.findFirst({ where: { code: { startsWith: p } }, orderBy: { code: "desc" }, select: { code: true } }))?.code ?? null,
    async (c) => !!(await db.returnRequest.findUnique({ where: { code: c } })),
  );
  return db.returnRequest.create({
    data: {
      code,
      orderId: r.order.id,
      userId,
      type: input.type,
      reason: input.reason,
      description: input.description || null,
      images: JSON.stringify(input.images),
      items: { create: lines },
    },
    select: { id: true, code: true },
  });
}

export async function listMyReturns(userId: string) {
  return db.returnRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { order: { select: { code: true } }, items: { include: { orderItem: { select: { productName: true, variantName: true } } } }, refunds: { select: { amount: true } } },
  });
}

export async function cancelMyReturn(userId: string, code: string) {
  const r = await db.returnRequest.findUnique({ where: { code } });
  if (!r || r.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy yêu cầu");
  const n = await db.returnRequest.updateMany({ where: { id: r.id, status: "REQUESTED" }, data: { status: "CANCELLED" } });
  if (!n.count) throw new AppError("INVALID_TRANSITION", "Chỉ hủy được yêu cầu đang chờ duyệt");
}

// ───────────────────────── Admin ─────────────────────────

export async function listReturns(q: { status?: string; q?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = { ...(q.status ? { status: q.status } : {}), ...(q.q ? { OR: [{ code: { contains: q.q.toUpperCase() } }, { order: { code: { contains: q.q.toUpperCase() } } }] } : {}) };
  const [total, items] = await Promise.all([
    db.returnRequest.count({ where }),
    db.returnRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { order: { select: { code: true, email: true } }, user: { select: { name: true } }, _count: { select: { items: true } } } }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getReturn(id: string) {
  const r = await db.returnRequest.findUnique({
    where: { id },
    include: {
      order: { select: { id: true, code: true, email: true, total: true, shippingFee: true, paymentMethod: true, paymentStatus: true, shippingAddress: true, deliveredAt: true } },
      user: { select: { name: true, email: true } },
      items: { include: { orderItem: true, serial: { select: { serial: true } } } },
      refunds: { include: { createdBy: { select: { name: true } } } },
      exchangeOrders: { select: { code: true, status: true } },
    },
  });
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy yêu cầu đổi trả");
  const refundAmount = r.items.reduce((s, i) => s + refundForLine(i.orderItem, i.quantity), 0);
  return { ...r, images: JSON.parse(r.images) as string[], refundAmount };
}

async function notifyReturn(r: { code: string; userId: string | null; order: { email: string } }, status: string, extra?: string) {
  await notifyUser(r.userId, { type: "RETURN", title: `Yêu cầu đổi trả ${r.code}`, body: `${RETURN_STATUS_LABELS[status]}${extra ? `: ${extra}` : ""}`, link: "/tai-khoan/doi-tra" });
  queueMail(simpleMail(r.order.email, `Yêu cầu đổi trả ${r.code}: ${RETURN_STATUS_LABELS[status]}`, [`Yêu cầu đổi trả ${r.code} đã chuyển sang trạng thái "${RETURN_STATUS_LABELS[status]}".`, ...(extra ? [extra] : [])], { label: "Xem yêu cầu", path: "/tai-khoan/doi-tra" }));
}

async function move(id: string, from: string, to: string, data: Record<string, unknown> = {}, tx: TxClient | typeof db = db) {
  const n = await tx.returnRequest.updateMany({ where: { id, status: from }, data: { status: to, ...data } });
  if (!n.count) throw new AppError("INVALID_TRANSITION", "Yêu cầu không ở trạng thái phù hợp (có thể vừa được người khác xử lý)");
}

export async function approveReturn(id: string, actor: Actor) {
  const r = await getReturn(id);
  await db.$transaction(async (tx) => {
    await move(id, "REQUESTED", "APPROVED", {}, tx);
    await audit(tx, actor, "return.approve", "ReturnRequest", id, {});
  });
  await notifyReturn(r, "APPROVED", "Vui lòng gửi sản phẩm về cửa hàng kèm phụ kiện và hóa đơn.");
}

export async function rejectReturn(id: string, reason: string, actor: Actor) {
  const r = await getReturn(id);
  await db.$transaction(async (tx) => {
    await move(id, "REQUESTED", "REJECTED", { rejectReason: reason }, tx);
    await audit(tx, actor, "return.reject", "ReturnRequest", id, { after: { reason } });
  });
  await notifyReturn(r, "REJECTED", `Lý do: ${reason}`);
}

/** Nhận hàng trả: nhập lại kho hoặc ghi nhận lỗi; vô hiệu bảo hành của serial đã trả */
export async function receiveReturn(id: string, conditions: { returnItemId: string; condition: "RESTOCK" | "DEFECTIVE" }[], actor: Actor) {
  const r = await getReturn(id);
  await db.$transaction(async (tx) => {
    await move(id, "APPROVED", "RECEIVED", {}, tx);
    for (const it of r.items) {
      const c = conditions.find((x) => x.returnItemId === it.id)?.condition;
      if (!c) throw new AppError("VALIDATION_ERROR", "Chọn tình trạng cho mọi sản phẩm trả về");
      await tx.returnItem.update({ where: { id: it.id }, data: { condition: c } });
      await tx.orderItem.update({ where: { id: it.orderItemId }, data: { returnedQuantity: { increment: it.quantity } } });
      if (it.serialId) {
        await tx.serialNumber.update({ where: { id: it.serialId }, data: { status: c === "RESTOCK" ? "IN_STOCK" : "DEFECTIVE" } });
        await tx.warranty.updateMany({ where: { serialId: it.serialId }, data: { isVoid: true } });
        await tx.orderItemSerial.deleteMany({ where: { serialId: it.serialId } });
      }
      if (c === "RESTOCK" && it.orderItem.variantId) {
        const v = await tx.productVariant.update({ where: { id: it.orderItem.variantId }, data: { stock: { increment: it.quantity } } });
        await tx.stockMovement.create({ data: { variantId: v.id, type: "RETURN", quantity: it.quantity, stockAfter: v.stock, refType: "RETURN", refId: id, createdById: actor.id } });
      }
    }
    await audit(tx, actor, "return.receive", "ReturnRequest", id, { after: { conditions } });
  });
  await notifyReturn(r, "RECEIVED");
}

/** Hoàn tất: hoàn tiền (REFUND) hoặc tạo đơn đổi hàng 0đ (EXCHANGE) */
export async function completeReturn(id: string, opts: { refundMethod?: string; refundShipping: boolean; note?: string }, actor: Actor) {
  const r = await getReturn(id);
  const result = await db.$transaction(async (tx) => {
    await move(id, "RECEIVED", "COMPLETED", { refundShipping: opts.refundShipping }, tx);
    let exchangeCode: string | null = null;
    let refund = 0;

    if (r.type === "REFUND") {
      if (!opts.refundMethod) throw new AppError("VALIDATION_ERROR", "Chọn hình thức hoàn tiền", { field: "refundMethod" });
      refund = r.refundAmount + (opts.refundShipping ? r.order.shippingFee : 0);
      await tx.refund.create({ data: { orderId: r.order.id, returnRequestId: id, amount: refund, method: opts.refundMethod, note: opts.note || null, createdById: actor.id } });
      const refunded = (await tx.refund.aggregate({ where: { orderId: r.order.id }, _sum: { amount: true } }))._sum.amount ?? 0;
      await tx.order.update({ where: { id: r.order.id }, data: { paymentStatus: refunded >= r.order.total ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    } else {
      // Đơn đổi hàng: cùng phiên bản, giá 0đ, giữ hàng như đơn thường
      const order = await tx.order.findUniqueOrThrow({ where: { id: r.order.id } });
      const lines = new Map<string, { item: (typeof r.items)[number]["orderItem"]; qty: number }>();
      for (const it of r.items) {
        const cur = lines.get(it.orderItemId);
        lines.set(it.orderItemId, { item: it.orderItem, qty: (cur?.qty ?? 0) + it.quantity });
      }
      for (const { item, qty } of lines.values()) {
        if (!item.variantId) throw new AppError("VALIDATION_ERROR", `"${item.productName}" không còn kinh doanh — hãy chọn hoàn tiền`);
        const ok = await tx.$executeRaw`UPDATE ProductVariant SET reserved = reserved + ${qty}, updatedAt = CURRENT_TIMESTAMP WHERE id = ${item.variantId} AND (stock - reserved) >= ${qty}`;
        if (!ok) throw new AppError("OUT_OF_STOCK", `Không đủ hàng để đổi "${item.productName} (${item.variantName})"`);
      }
      exchangeCode = generateOrderCode();
      await tx.order.create({
        data: {
          code: exchangeCode,
          type: "EXCHANGE",
          userId: order.userId,
          email: order.email,
          status: "PENDING",
          paymentStatus: "PAID",
          paymentMethod: "COD",
          shippingMethod: "STANDARD",
          shippingAddress: order.shippingAddress,
          shippingPhone: order.shippingPhone,
          subtotal: 0,
          total: 0,
          parentReturnId: id,
          internalNote: `Đơn đổi hàng cho yêu cầu ${r.code} (đơn gốc ${order.code})`,
          items: {
            create: [...lines.values()].map(({ item, qty }) => ({
              variantId: item.variantId,
              productId: item.productId,
              productName: item.productName,
              variantName: item.variantName,
              sku: item.sku,
              imageUrl: item.imageUrl,
              unitPrice: 0,
              quantity: qty,
              lineTotal: 0,
              warrantyMonths: item.warrantyMonths,
            })),
          },
          statusHistory: { create: { toStatus: "PENDING", actorId: actor.id, note: `Tạo từ yêu cầu đổi trả ${r.code}` } },
        },
      });
    }

    // Trả hết mọi sản phẩm → đơn gốc chuyển RETURNED
    const items = await tx.orderItem.findMany({ where: { orderId: r.order.id }, select: { quantity: true, returnedQuantity: true } });
    if (r.type === "REFUND" && items.every((i) => i.returnedQuantity >= i.quantity)) {
      await tx.order.update({ where: { id: r.order.id }, data: { status: "RETURNED" } });
      await tx.orderStatusHistory.create({ data: { orderId: r.order.id, fromStatus: "COMPLETED", toStatus: "RETURNED", note: `Khách trả toàn bộ sản phẩm (${r.code})`, actorId: actor.id } });
    }
    await audit(tx, actor, "return.complete", "ReturnRequest", id, { after: { refund, exchangeCode } });
    return { refund, exchangeCode };
  });
  await notifyReturn(r, "COMPLETED", result.exchangeCode ? `Đơn đổi hàng ${result.exchangeCode} đã được tạo.` : `Số tiền hoàn: ${result.refund.toLocaleString("vi-VN")}đ.`);
  return result;
}
