/**
 * Chuyển trạng thái đơn hàng và các tác động kho/serial/bảo hành — docs/03 mục 2.1, 6.1, 7.2.
 * Dùng chung cho khách (hủy đơn), nhân viên (admin) và job hệ thống.
 */
import "server-only";
import { z } from "zod";
import type { OrderStatus } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { canTransition, type OrderActor } from "@/lib/order-state";
import { audit, type Actor } from "@/server/audit";
import { db, type TxClient } from "@/server/db";

export const transitionSchema = z.object({
  to: z.enum(["CONFIRMED", "SHIPPING", "DELIVERY_FAILED", "COMPLETED", "CANCELLED"]),
  note: z.string().trim().max(500).optional(),
  reason: z.string().trim().max(300).optional(),
  carrier: z.string().trim().max(50).optional(),
  trackingCode: z.string().trim().max(50).optional(),
  serials: z.array(z.object({ orderItemId: z.string(), serialIds: z.array(z.string()) })).optional(),
});
export type TransitionInput = z.infer<typeof transitionSchema>;

type Who = { actor: OrderActor; userId: string | null; staff?: Actor };

const PREPAID = ["BANK_TRANSFER", "VNPAY", "MOMO"];

function addMonths(d: Date, months: number) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + months);
  return r;
}

export async function transitionOrder(orderId: string, input: TransitionInput, who: Who) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: { include: { variant: { include: { product: { select: { trackSerial: true } } } }, serials: true } } },
    });
    if (!order) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
    const from = order.status as OrderStatus;
    const to = input.to as OrderStatus;
    if (!canTransition(from, to, who.actor)) {
      throw new AppError("INVALID_TRANSITION", "Không thể chuyển đơn hàng sang trạng thái này");
    }

    // Cập nhật có điều kiện: nếu người khác vừa đổi trạng thái thì dừng
    const lock = await tx.order.updateMany({ where: { id: orderId, status: from }, data: { status: to } });
    if (lock.count === 0) throw new AppError("INVALID_TRANSITION", "Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại trang");

    const now = new Date();
    const data: Record<string, unknown> = {};
    let note = input.note || null;

    switch (to) {
      case "CONFIRMED": {
        if (PREPAID.includes(order.paymentMethod) && order.paymentStatus !== "PAID") {
          throw new AppError("VALIDATION_ERROR", "Đơn thanh toán trước phải được thanh toán rồi mới xác nhận");
        }
        if (order.type === "PREORDER") {
          // Đơn đặt trước chưa giữ hàng → giữ hàng khi xác nhận (thường qua "Phân bổ hàng")
          for (const it of order.items) {
            if (!it.variantId) continue;
            const ok = await tx.$executeRaw`UPDATE ProductVariant SET reserved = reserved + ${it.quantity}, updatedAt = CURRENT_TIMESTAMP WHERE id = ${it.variantId} AND (stock - reserved) >= ${it.quantity}`;
            if (!ok) throw new AppError("OUT_OF_STOCK", `Chưa đủ hàng để xác nhận đơn đặt trước "${it.productName}"`);
          }
        }
        data.confirmedAt = now;
        break;
      }
      case "SHIPPING": {
        if (!input.carrier || !input.trackingCode) {
          throw new AppError("VALIDATION_ERROR", "Vui lòng nhập đơn vị vận chuyển và mã vận đơn", { field: "trackingCode" });
        }
        data.carrier = input.carrier;
        data.trackingCode = input.trackingCode;
        if (from === "CONFIRMED") {
          await shipItems(tx, order, input.serials ?? [], who.userId);
          data.shippedAt = now;
        } else {
          note = note ?? "Giao lại";
        }
        break;
      }
      case "DELIVERY_FAILED": {
        if (!input.reason) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập lý do giao thất bại", { field: "reason" });
        note = `Giao thất bại: ${input.reason}`;
        break;
      }
      case "COMPLETED": {
        data.deliveredAt = now;
        if (order.paymentMethod === "COD" && order.paymentStatus !== "PAID") {
          data.paymentStatus = "PAID";
          await tx.payment.create({ data: { orderId, method: "COD", amount: order.total, status: "SUCCESS", paidAt: now } });
        }
        // Đặt trước: phần còn lại sau cọc thu COD khi giao
        if (order.depositAmount !== null && order.depositAmount < order.total) {
          await tx.payment.create({ data: { orderId, method: "COD", amount: order.total - order.depositAmount, status: "SUCCESS", paidAt: now } });
          data.paymentStatus = "PAID";
        }
        for (const it of order.items) {
          if (it.productId) await tx.product.updateMany({ where: { id: it.productId }, data: { soldCount: { increment: it.quantity } } });
          for (const s of it.serials) {
            await tx.warranty.upsert({
              where: { serialId: s.serialId },
              create: { serialId: s.serialId, orderItemId: it.id, productName: it.productName, startDate: now, endDate: addMonths(now, it.warrantyMonths) },
              update: {},
            });
          }
        }
        break;
      }
      case "CANCELLED": {
        if (!input.reason || input.reason.length < 3) throw new AppError("VALIDATION_ERROR", "Vui lòng nhập lý do hủy", { field: "reason" });
        data.cancelReason = input.reason;
        data.cancelledAt = now;
        note = `Lý do: ${input.reason}`;
        // Đặt trước ở PENDING chưa giữ hàng
        if (from === "CONFIRMED" || (from === "PENDING" && order.type !== "PREORDER")) {
          for (const it of order.items) {
            if (!it.variantId) continue;
            await tx.$executeRaw`UPDATE ProductVariant SET reserved = MAX(reserved - ${it.quantity}, 0), updatedAt = CURRENT_TIMESTAMP WHERE id = ${it.variantId}`;
          }
        } else if (from === "DELIVERY_FAILED") {
          await returnShippedItems(tx, order, who.userId);
        }
        // Trả suất flash sale
        for (const it of order.items) {
          if (it.flashSaleItemId) await tx.$executeRaw`UPDATE FlashSaleItem SET soldCount = MAX(soldCount - ${it.quantity}, 0) WHERE id = ${it.flashSaleItemId}`;
        }
        if (order.voucherId) {
          await tx.voucherUsage.deleteMany({ where: { orderId } });
          await tx.voucher.updateMany({ where: { id: order.voucherId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
        }
        // Đã thanh toán trước → cần hoàn tiền: ghi chú để kế toán xử lý (hoàn tiền thủ công ở màn đổi trả/hoàn tiền)
        if (order.paymentStatus === "PAID") note = `${note} · Cần hoàn tiền ${(order.depositAmount ?? order.total).toLocaleString("vi-VN")}₫`;
        break;
      }
    }

    if (Object.keys(data).length) await tx.order.update({ where: { id: orderId }, data });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: from, toStatus: to, note, actorId: who.userId } });
    if (who.staff) await audit(tx, who.staff, `order.${to.toLowerCase()}`, "Order", orderId, { before: { status: from }, after: { status: to, ...input } });
    if (order.userId) {
      await tx.notification.create({
        data: { userId: order.userId, type: "ORDER", title: `Đơn hàng ${order.code}`, body: STATUS_MESSAGES[to], link: `/tai-khoan/don-hang/${order.code}` },
      });
    }
    return { code: order.code, from, to, email: order.email, userId: order.userId };
  });
}

const STATUS_MESSAGES: Record<string, string> = {
  CONFIRMED: "Đơn hàng đã được xác nhận và đang được chuẩn bị.",
  SHIPPING: "Đơn hàng đang được giao tới bạn.",
  DELIVERY_FAILED: "Giao hàng không thành công, shop sẽ liên hệ lại với bạn.",
  COMPLETED: "Đơn hàng đã giao thành công. Cảm ơn bạn đã mua sắm!",
  CANCELLED: "Đơn hàng đã bị hủy.",
};

type OrderWithItems = {
  id: string;
  code: string;
  items: {
    id: string;
    variantId: string | null;
    quantity: number;
    productName: string;
    variant: { product: { trackSerial: boolean } } | null;
  }[];
};

/** CONFIRMED → SHIPPING: trừ kho thật, nhả giữ, gán serial (IN_STOCK → SOLD) */
async function shipItems(tx: TxClient, order: OrderWithItems, serials: { orderItemId: string; serialIds: string[] }[], actorId: string | null) {
  for (const it of order.items) {
    if (!it.variantId) throw new AppError("VALIDATION_ERROR", `Sản phẩm "${it.productName}" đã bị xóa, không thể giao`);
    const affected = await tx.$executeRaw`
      UPDATE ProductVariant SET stock = stock - ${it.quantity}, reserved = MAX(reserved - ${it.quantity}, 0), updatedAt = CURRENT_TIMESTAMP
      WHERE id = ${it.variantId} AND stock >= ${it.quantity}`;
    if (affected === 0) throw new AppError("OUT_OF_STOCK", `Không đủ hàng trong kho để giao "${it.productName}"`);
    const v = await tx.productVariant.findUniqueOrThrow({ where: { id: it.variantId }, select: { stock: true } });
    await tx.stockMovement.create({
      data: { variantId: it.variantId, type: "SALE", quantity: -it.quantity, stockAfter: v.stock, refType: "ORDER", refId: order.id, createdById: actorId },
    });

    if (it.variant?.product.trackSerial) {
      const ids = [...new Set(serials.find((s) => s.orderItemId === it.id)?.serialIds ?? [])];
      if (ids.length !== it.quantity) {
        throw new AppError("VALIDATION_ERROR", `Cần chọn đủ ${it.quantity} serial/IMEI cho "${it.productName}"`, { orderItemId: it.id });
      }
      const { count } = await tx.serialNumber.updateMany({
        where: { id: { in: ids }, variantId: it.variantId, status: "IN_STOCK" },
        data: { status: "SOLD" },
      });
      if (count !== ids.length) {
        throw new AppError("VALIDATION_ERROR", `Serial/IMEI của "${it.productName}" không hợp lệ hoặc không còn trong kho`, { orderItemId: it.id });
      }
      await tx.orderItemSerial.createMany({ data: ids.map((serialId) => ({ orderItemId: it.id, serialId })) });
    }
  }
}

/** DELIVERY_FAILED → CANCELLED: hàng hoàn về kho, serial về IN_STOCK */
async function returnShippedItems(tx: TxClient, order: OrderWithItems & { items: { serials: { serialId: string }[] }[] }, actorId: string | null) {
  for (const it of order.items) {
    if (!it.variantId) continue;
    const v = await tx.productVariant.update({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } }, select: { stock: true } });
    await tx.stockMovement.create({
      data: { variantId: it.variantId, type: "CANCEL_RETURN", quantity: it.quantity, stockAfter: v.stock, refType: "ORDER", refId: order.id, createdById: actorId },
    });
    const serialIds = it.serials.map((s) => s.serialId);
    if (serialIds.length) {
      await tx.serialNumber.updateMany({ where: { id: { in: serialIds } }, data: { status: "IN_STOCK" } });
      // Bỏ liên kết để serial bán lại được (OrderItemSerial.serialId là duy nhất)
      await tx.orderItemSerial.deleteMany({ where: { orderItemId: it.id } });
    }
  }
}

export async function confirmPayment(orderId: string, staff: Actor) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId } });
    if (!o) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
    if (o.paymentStatus === "PAID") throw new AppError("CONFLICT", "Đơn hàng đã được thanh toán");
    if (o.status === "CANCELLED") throw new AppError("INVALID_TRANSITION", "Đơn đã hủy");
    const amount = o.depositAmount ?? o.total;
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
    await tx.payment.create({ data: { orderId, method: o.paymentMethod, amount, status: "SUCCESS", paidAt: new Date() } });
    await tx.orderStatusHistory.create({
      data: { orderId, fromStatus: o.status, toStatus: o.status, note: `Đã nhận thanh toán ${amount.toLocaleString("vi-VN")}₫`, actorId: staff.id },
    });
    await audit(tx, staff, "order.confirm_payment", "Order", orderId, { after: { paymentStatus: "PAID", amount } });
  });
}

export async function updateInternalNote(orderId: string, internalNote: string, staff: Actor) {
  const o = await db.order.findUnique({ where: { id: orderId }, select: { internalNote: true } });
  if (!o) throw new AppError("NOT_FOUND", "Không tìm thấy đơn hàng");
  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { internalNote: internalNote || null } });
    await audit(tx, staff, "order.note", "Order", orderId, { before: o, after: { internalNote } });
  });
}

/**
 * Hàng về: giữ hàng cho các đơn đặt trước đã cọc theo thứ tự thời gian đặt (docs/03 mục 8).
 * Đơn nào giữ được hàng thì chuyển CONFIRMED; dừng khi hết hàng.
 */
export async function allocatePreorders(variantId: string, staff: Actor) {
  const orders = await db.order.findMany({
    where: { type: "PREORDER", status: "PENDING", paymentStatus: "PAID", items: { some: { variantId } } },
    orderBy: { createdAt: "asc" },
    select: { id: true, code: true },
  });
  const confirmed: string[] = [];
  for (const o of orders) {
    try {
      await transitionOrder(o.id, { to: "CONFIRMED", note: "Phân bổ hàng cho đơn đặt trước" }, { actor: { type: "STAFF", role: staff.role as never }, userId: staff.id, staff });
      confirmed.push(o.code);
    } catch (e) {
      if (e instanceof AppError && e.code === "OUT_OF_STOCK") break;
      throw e;
    }
  }
  return { confirmed, waiting: orders.length - confirmed.length };
}
