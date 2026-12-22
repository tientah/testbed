/** Admin: phiếu bảo hành — AD-40, docs/03 mục 6.2 */
import "server-only";
import { AppError } from "@/lib/errors";
import type { WarrantyTicketInput, WarrantyTransitionInput } from "@/lib/validators/warranty";
import { WARRANTY_TICKET_LABELS, canTicketTransition, nextTicketStatuses } from "@/lib/warranty-state";
import { audit, type Actor } from "@/server/audit";
import { dailyCode } from "@/server/codes";
import { db } from "@/server/db";
import { queueMail } from "@/server/mailer";
import { simpleMail } from "@/server/mail-templates";

export async function listTickets(q: { q?: string; status?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = {
    ...(q.status ? { status: q.status } : {}),
    ...(q.q ? { OR: [{ code: { contains: q.q.toUpperCase() } }, { serial: { contains: q.q.toUpperCase() } }, { customerPhone: { contains: q.q } }] } : {}),
  };
  const [total, items] = await Promise.all([
    db.warrantyTicket.count({ where }),
    db.warrantyTicket.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { warranty: { select: { productName: true, endDate: true } } } }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Thông tin serial khi tiếp nhận: sản phẩm, hạn bảo hành, chủ đơn (để điền sẵn) */
export async function serialInfoForTicket(serial: string) {
  const s = await db.serialNumber.findUnique({
    where: { serial: serial.trim().toUpperCase() },
    include: {
      variant: { select: { name: true, product: { select: { name: true } } } },
      warranty: { include: { orderItem: { select: { order: { select: { code: true, email: true, shippingAddress: true } } } } } },
    },
  });
  if (!s) return null;
  const order = s.warranty?.orderItem.order;
  const addr = order ? (JSON.parse(order.shippingAddress) as { fullName: string; phone: string }) : null;
  return {
    serial: s.serial,
    productName: `${s.variant.product.name} (${s.variant.name})`,
    warranty: s.warranty ? { endDate: s.warranty.endDate, isVoid: s.warranty.isVoid, inWarranty: !s.warranty.isVoid && s.warranty.endDate >= new Date() } : null,
    orderCode: order?.code ?? null,
    customerName: addr?.fullName ?? null,
    customerPhone: addr?.phone ?? null,
  };
}

export async function createTicket(input: WarrantyTicketInput, actor: Actor) {
  const s = await db.serialNumber.findUnique({ where: { serial: input.serial }, include: { warranty: true } });
  const w = s?.warranty ?? null;
  const inWarranty = !!w && !w.isVoid && w.endDate >= new Date();
  const code = await dailyCode(
    "BH",
    async (p) => (await db.warrantyTicket.findFirst({ where: { code: { startsWith: p } }, orderBy: { code: "desc" }, select: { code: true } }))?.code ?? null,
    async (c) => !!(await db.warrantyTicket.findUnique({ where: { code: c } })),
  );
  return db.$transaction(async (tx) => {
    const t = await tx.warrantyTicket.create({
      data: {
        code,
        warrantyId: w?.id ?? null,
        serial: input.serial,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        issue: input.issue,
        deviceCondition: input.deviceCondition || null,
        accessories: input.accessories || null,
        images: JSON.stringify(input.images),
        // Hết hạn / không tìm thấy bảo hành → vẫn nhận nhưng là sửa chữa có phí
        isPaid: !inWarranty,
        expectedReturnAt: input.expectedReturnAt ?? null,
        createdById: actor.id,
        history: { create: { toStatus: "RECEIVED", note: inWarranty ? "Tiếp nhận bảo hành" : "Tiếp nhận sửa chữa (ngoài bảo hành)", actorId: actor.id } },
      },
    });
    await audit(tx, actor, "warranty.create", "WarrantyTicket", t.id, { after: t });
    return t;
  });
}

export async function getTicket(id: string) {
  const t = await db.warrantyTicket.findUnique({
    where: { id },
    include: {
      warranty: { include: { serial: { include: { variant: { select: { id: true, name: true, product: { select: { name: true } } } } } }, orderItem: { select: { order: { select: { code: true, email: true } } } } } },
      createdBy: { select: { name: true } },
      history: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!t) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu bảo hành");
  return { ...t, images: JSON.parse(t.images) as string[], nextStatuses: nextTicketStatuses(t.status) };
}

export async function transitionTicket(id: string, input: WarrantyTransitionInput, actor: Actor) {
  const res = await db.$transaction(async (tx) => {
    const t = await tx.warrantyTicket.findUnique({ where: { id }, include: { warranty: { include: { serial: true } } } });
    if (!t) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu bảo hành");
    if (!canTicketTransition(t.status, input.to)) throw new AppError("INVALID_TRANSITION", "Không thể chuyển phiếu sang trạng thái này");
    if (input.to === "REJECTED" && !input.note) throw new AppError("VALIDATION_ERROR", "Nhập lý do từ chối bảo hành", { field: "note" });

    const data: Record<string, unknown> = { status: input.to };
    if (input.cost !== undefined) data.cost = input.cost;
    if (input.expectedReturnAt !== undefined) data.expectedReturnAt = input.expectedReturnAt;

    if (input.to === "DONE") {
      if (!input.resolution) throw new AppError("VALIDATION_ERROR", "Chọn kết quả xử lý: sửa chữa hoặc đổi máy mới", { field: "resolution" });
      data.resolution = input.resolution;
      if (input.resolution === "REPLACE") {
        if (!t.warranty) throw new AppError("VALIDATION_ERROR", "Chỉ đổi máy mới cho máy có bảo hành theo serial");
        if (!input.replacementSerialId) throw new AppError("VALIDATION_ERROR", "Chọn serial máy mới trong kho", { field: "replacementSerialId" });
        const old = t.warranty.serial;
        const fresh = await tx.serialNumber.findUnique({ where: { id: input.replacementSerialId } });
        if (!fresh || fresh.status !== "IN_STOCK" || fresh.variantId !== old.variantId) throw new AppError("VALIDATION_ERROR", "Serial mới phải còn trong kho và cùng phiên bản sản phẩm");
        // Lấy 1 máy từ kho (có điều kiện: còn hàng chưa bị giữ)
        const ok = await tx.$executeRaw`UPDATE ProductVariant SET stock = stock - 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ${old.variantId} AND stock - reserved >= 1`;
        if (!ok) throw new AppError("OUT_OF_STOCK", "Không còn máy trống trong kho để đổi");
        const v = await tx.productVariant.findUniqueOrThrow({ where: { id: old.variantId } });
        await tx.stockMovement.create({ data: { variantId: v.id, type: "ADJUSTMENT", quantity: -1, stockAfter: v.stock, refType: "WARRANTY", refId: t.id, createdById: actor.id } });
        await tx.serialNumber.update({ where: { id: old.id }, data: { status: "DEFECTIVE" } });
        await tx.serialNumber.update({ where: { id: fresh.id }, data: { status: "SOLD" } });
        // Bảo hành chuyển sang serial mới, giữ nguyên ngày hết hạn
        await tx.warranty.update({ where: { id: t.warranty.id }, data: { serialId: fresh.id } });
        input.note = `${input.note ? `${input.note}. ` : ""}Đổi máy mới: ${old.serial} → ${fresh.serial}`;
      }
    }

    const updated = await tx.warrantyTicket.update({ where: { id }, data });
    await tx.warrantyTicketHistory.create({ data: { ticketId: id, fromStatus: t.status, toStatus: input.to, note: input.note || null, actorId: actor.id } });
    await audit(tx, actor, "warranty.transition", "WarrantyTicket", id, { before: { status: t.status }, after: { status: input.to, note: input.note } });
    return { ticket: updated, warrantyId: t.warrantyId };
  });

  // Email cho khách (nếu bảo hành gắn với đơn có email)
  if (res.warrantyId) {
    const w = await db.warranty.findUnique({ where: { id: res.warrantyId }, select: { orderItem: { select: { order: { select: { email: true } } } } } });
    const email = w?.orderItem.order.email;
    if (email) {
      queueMail(
        simpleMail(email, `Phiếu bảo hành ${res.ticket.code}: ${WARRANTY_TICKET_LABELS[input.to]}`, [
          `Chào ${res.ticket.customerName},`,
          `Phiếu bảo hành ${res.ticket.code} (serial ${res.ticket.serial}) đã chuyển sang trạng thái "${WARRANTY_TICKET_LABELS[input.to]}".`,
          ...(input.note ? [`Ghi chú: ${input.note}`] : []),
        ], { label: "Tra cứu bảo hành", path: `/bao-hanh?q=${encodeURIComponent(res.ticket.serial)}` }),
      );
    }
  }
  return res.ticket;
}
