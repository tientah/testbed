/** Admin: tồn kho (AD-20), phiếu nhập/điều chỉnh (AD-21), serial (AD-22). */
import "server-only";
import { randomInt } from "node:crypto";
import type { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { LIMITS } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { normalizeSearch } from "@/lib/text";
import type { receiptInputSchema, supplierInputSchema } from "@/lib/validators/admin-inventory";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";
import { getSetting } from "../settings.service";

// ───────── Tồn kho ─────────

export async function listInventory(q: { q?: string; filter?: "low" | "out"; page?: number }) {
  const { lowStockThreshold } = await getSetting("inventory");
  const page = Math.max(1, q.page ?? 1);
  const pageSize = 30;
  const words = q.q ? normalizeSearch(q.q).split(" ").filter(Boolean) : [];
  const like = words.map((w) => `%${w}%`);

  // Lọc theo "có thể bán" cần so sánh 2 cột → dùng SQL thô để lấy id
  const conds: Prisma.Sql[] = [];
  conds.push(Prisma.sql`p.deletedAt IS NULL`);
  for (const l of like) conds.push(Prisma.sql`(p.searchText LIKE ${l} OR LOWER(v.sku) LIKE ${l})`);
  if (q.filter === "out") conds.push(Prisma.sql`v.isActive = 1 AND (v.stock - v.reserved) <= 0`);
  if (q.filter === "low") conds.push(Prisma.sql`v.isActive = 1 AND (v.stock - v.reserved) <= COALESCE(v.lowStockThreshold, ${lowStockThreshold})`);
  const where = Prisma.join(conds, " AND ");
  const [countRow, idRows] = await Promise.all([
    db.$queryRaw<{ n: bigint | number }[]>`SELECT COUNT(*) AS n FROM ProductVariant v JOIN Product p ON p.id = v.productId WHERE ${where}`,
    db.$queryRaw<{ id: string }[]>`
      SELECT v.id FROM ProductVariant v JOIN Product p ON p.id = v.productId WHERE ${where}
      ORDER BY (v.stock - v.reserved) ASC, p.name ASC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
  ]);
  const total = Number(countRow[0]?.n ?? 0);
  const variants = await db.productVariant.findMany({
    where: { id: { in: idRows.map((r) => r.id) } },
    include: { product: { select: { id: true, name: true, trackSerial: true } }, _count: { select: { serials: { where: { status: "IN_STOCK" } } } } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  return {
    items: idRows
      .map((r) => byId.get(r.id)!)
      .map((v) => {
        const available = v.stock - v.reserved;
        const threshold = v.lowStockThreshold ?? lowStockThreshold;
        return {
          id: v.id,
          sku: v.sku,
          name: v.name,
          productId: v.product.id,
          productName: v.product.name,
          trackSerial: v.product.trackSerial,
          isActive: v.isActive,
          stock: v.stock,
          reserved: v.reserved,
          available,
          threshold,
          serialsInStock: v._count.serials,
          level: available <= 0 ? ("out" as const) : available <= threshold ? ("low" as const) : ("ok" as const),
        };
      }),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getVariantMovements(variantId: string) {
  const v = await db.productVariant.findUnique({ where: { id: variantId }, include: { product: { select: { name: true, trackSerial: true } } } });
  if (!v) throw new AppError("NOT_FOUND", "Không tìm thấy biến thể");
  const moves = await db.stockMovement.findMany({
    where: { variantId },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { createdBy: { select: { name: true } } },
  });
  const refs = new Map<string, string>();
  const receiptIds = moves.filter((m) => m.refType === "RECEIPT" && m.refId).map((m) => m.refId!);
  const orderIds = moves.filter((m) => m.refType === "ORDER" && m.refId).map((m) => m.refId!);
  for (const r of await db.stockReceipt.findMany({ where: { id: { in: receiptIds } }, select: { id: true, code: true } })) refs.set(r.id, r.code);
  for (const o of await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, code: true } })) refs.set(o.id, o.code);
  const serials = v.product.trackSerial
    ? await db.serialNumber.groupBy({ by: ["status"], where: { variantId }, _count: { _all: true } })
    : [];
  return {
    variant: { id: v.id, sku: v.sku, name: v.name, productId: v.productId, productName: v.product.name, stock: v.stock, reserved: v.reserved, trackSerial: v.product.trackSerial },
    serialCounts: Object.fromEntries(serials.map((s) => [s.status, s._count._all])) as Record<string, number>,
    movements: moves.map((m) => ({
      id: m.id,
      type: m.type,
      quantity: m.quantity,
      stockAfter: m.stockAfter,
      refType: m.refType,
      refId: m.refId,
      refCode: m.refId ? (refs.get(m.refId) ?? null) : null,
      actor: m.createdBy?.name ?? "Hệ thống",
      createdAt: m.createdAt,
    })),
  };
}

/** Tìm biến thể để thêm vào phiếu nhập */
export async function searchVariants(q: string) {
  const words = normalizeSearch(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  const rows = await db.productVariant.findMany({
    where: {
      product: { deletedAt: null },
      OR: [{ sku: { contains: q.trim().toUpperCase() } }, { product: { AND: words.map((w) => ({ searchText: { contains: w } })) } }],
    },
    take: 20,
    orderBy: { sku: "asc" },
    include: { product: { select: { name: true, trackSerial: true } } },
  });
  return rows.map((v) => ({ id: v.id, productId: v.productId, price: v.price, sku: v.sku, name: v.name, productName: v.product.name, trackSerial: v.product.trackSerial, stock: v.stock, reserved: v.reserved, costPrice: v.costPrice }));
}

// ───────── Nhà cung cấp ─────────

export const listSuppliers = () => db.supplier.findMany({ orderBy: { name: "asc" } });

export async function createSupplier(input: z.output<typeof supplierInputSchema>, actor: Actor) {
  return db.$transaction(async (tx) => {
    const s = await tx.supplier.create({ data: input });
    await audit(tx, actor, "supplier.create", "Supplier", s.id, { after: input });
    return s;
  });
}

// ───────── Phiếu nhập / điều chỉnh ─────────

export async function listReceipts(q: { type?: string; status?: string; page?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = LIMITS.productPageSize;
  const where: Prisma.StockReceiptWhereInput = { ...(q.type ? { type: q.type } : {}), ...(q.status ? { status: q.status } : {}) };
  const [total, rows] = await Promise.all([
    db.stockReceipt.count({ where }),
    db.stockReceipt.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { supplier: { select: { name: true } }, createdBy: { select: { name: true } }, items: { select: { quantity: true, unitCost: true } } },
    }),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      code: r.code,
      type: r.type,
      status: r.status,
      supplierName: r.supplier?.name ?? null,
      createdBy: r.createdBy.name,
      createdAt: r.createdAt,
      confirmedAt: r.confirmedAt,
      lineCount: r.items.length,
      totalQty: r.items.reduce((n, i) => n + i.quantity, 0),
      totalCost: r.items.reduce((n, i) => n + (i.unitCost ?? 0) * Math.max(0, i.quantity), 0),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getReceipt(id: string) {
  const r = await db.stockReceipt.findUnique({
    where: { id },
    include: {
      supplier: true,
      createdBy: { select: { name: true } },
      items: { include: { variant: { include: { product: { select: { name: true, trackSerial: true } } } } } },
    },
  });
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu");
  return {
    id: r.id,
    code: r.code,
    type: r.type as "IMPORT" | "ADJUSTMENT",
    status: r.status as "DRAFT" | "CONFIRMED",
    supplierId: r.supplierId,
    supplierName: r.supplier?.name ?? null,
    note: r.note,
    createdBy: r.createdBy.name,
    createdAt: r.createdAt,
    confirmedAt: r.confirmedAt,
    items: r.items.map((i) => ({
      variantId: i.variantId,
      sku: i.variant.sku,
      name: i.variant.name,
      productName: i.variant.product.name,
      trackSerial: i.variant.product.trackSerial,
      stock: i.variant.stock,
      reserved: i.variant.reserved,
      quantity: i.quantity,
      unitCost: i.unitCost,
      reason: i.reason,
      serials: i.serials ? (JSON.parse(i.serials) as string[]) : [],
    })),
  };
}

async function receiptCode(type: string): Promise<string> {
  const vn = new Date(Date.now() + 7 * 3600_000).toISOString().slice(2, 10).replace(/-/g, "");
  for (let i = 0; i < 5; i++) {
    const code = `${type === "IMPORT" ? "PN" : "DC"}${vn}${String(randomInt(10_000)).padStart(4, "0")}`;
    if (!(await db.stockReceipt.findUnique({ where: { code } }))) return code;
  }
  throw new Error("Không tạo được mã phiếu");
}

type ReceiptData = z.output<typeof receiptInputSchema>;

async function validateItems(input: ReceiptData) {
  const variants = await db.productVariant.findMany({
    where: { id: { in: input.items.map((i) => i.variantId) } },
    include: { product: { select: { trackSerial: true, name: true } } },
  });
  if (variants.length !== input.items.length) throw new AppError("VALIDATION_ERROR", "Có biến thể không tồn tại trong phiếu");
  return new Map(variants.map((v) => [v.id, v]));
}

export async function saveReceipt(id: string | null, input: ReceiptData, actor: Actor) {
  await validateItems(input);
  if (input.supplierId && !(await db.supplier.findUnique({ where: { id: input.supplierId } }))) {
    throw new AppError("VALIDATION_ERROR", "Nhà cung cấp không tồn tại", { field: "supplierId" });
  }
  const items = input.items.map((i) => ({
    variantId: i.variantId,
    quantity: i.quantity,
    unitCost: i.unitCost ?? null,
    reason: i.reason ?? null,
    serials: i.serials.length ? JSON.stringify(i.serials) : null,
  }));
  return db.$transaction(async (tx) => {
    if (id) {
      const r = await tx.stockReceipt.findUnique({ where: { id } });
      if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu");
      if (r.status !== "DRAFT") throw new AppError("CONFLICT", "Phiếu đã xác nhận, không sửa được. Hãy tạo phiếu điều chỉnh.");
      if (r.type !== input.type) throw new AppError("VALIDATION_ERROR", "Không đổi được loại phiếu");
      await tx.stockReceiptItem.deleteMany({ where: { receiptId: id } });
      await tx.stockReceipt.update({ where: { id }, data: { supplierId: input.supplierId, note: input.note, items: { create: items } } });
      await audit(tx, actor, "receipt.update", "StockReceipt", id, { after: input });
      return { id, code: r.code };
    }
    const code = await receiptCode(input.type);
    const r = await tx.stockReceipt.create({
      data: { code, type: input.type, supplierId: input.supplierId, note: input.note, createdById: actor.id, items: { create: items } },
    });
    await audit(tx, actor, "receipt.create", "StockReceipt", r.id, { after: input });
    return { id: r.id, code };
  });
}

export async function deleteReceipt(id: string, actor: Actor) {
  const r = await db.stockReceipt.findUnique({ where: { id } });
  if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy phiếu");
  if (r.status !== "DRAFT") throw new AppError("CONFLICT", "Chỉ xóa được phiếu nháp");
  await db.$transaction(async (tx) => {
    await tx.stockReceipt.delete({ where: { id } });
    await audit(tx, actor, "receipt.delete", "StockReceipt", id, { before: { code: r.code } });
  });
}

/** Xác nhận phiếu: cập nhật tồn kho, tạo/đổi trạng thái serial, ghi StockMovement. Không hoàn tác được. */
export async function confirmReceipt(id: string, actor: Actor) {
  const r = await getReceipt(id);
  if (r.status !== "DRAFT") throw new AppError("CONFLICT", "Phiếu đã được xác nhận");

  // Kiểm tra serial trước khi ghi
  const allNew: string[] = [];
  for (const it of r.items) {
    if (!it.trackSerial) {
      if (it.serials.length) throw new AppError("VALIDATION_ERROR", `"${it.productName}" không quản lý serial, hãy bỏ danh sách serial`);
      continue;
    }
    const need = Math.abs(it.quantity);
    if (it.serials.length !== need) {
      throw new AppError("VALIDATION_ERROR", `"${it.productName} (${it.name})" cần đúng ${need} serial/IMEI, đang có ${it.serials.length}`, { variantId: it.variantId });
    }
    if (new Set(it.serials).size !== it.serials.length) throw new AppError("VALIDATION_ERROR", `Serial bị trùng trong dòng "${it.sku}"`);
    if (it.quantity > 0) allNew.push(...it.serials);
  }
  if (new Set(allNew).size !== allNew.length) throw new AppError("VALIDATION_ERROR", "Serial bị trùng giữa các dòng của phiếu");
  if (allNew.length) {
    const exists = await db.serialNumber.findMany({ where: { serial: { in: allNew } }, select: { serial: true }, take: 5 });
    if (exists.length) throw new AppError("CONFLICT", `Serial đã tồn tại trong hệ thống: ${exists.map((e) => e.serial).join(", ")}`);
  }

  await db.$transaction(async (tx) => {
    const lock = await tx.stockReceipt.updateMany({ where: { id, status: "DRAFT" }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
    if (!lock.count) throw new AppError("CONFLICT", "Phiếu đã được xác nhận");

    for (const it of r.items) {
      if (it.quantity > 0) {
        await tx.productVariant.update({
          where: { id: it.variantId },
          data: { stock: { increment: it.quantity }, ...(r.type === "IMPORT" && it.unitCost ? { costPrice: it.unitCost } : {}) },
        });
        if (it.serials.length) {
          await tx.serialNumber.createMany({ data: it.serials.map((serial) => ({ serial, variantId: it.variantId, receiptId: id, status: "IN_STOCK" })) });
        }
      } else {
        const qty = -it.quantity;
        const affected = await tx.$executeRaw`
          UPDATE ProductVariant SET stock = stock - ${qty}, updatedAt = CURRENT_TIMESTAMP
          WHERE id = ${it.variantId} AND (stock - reserved) >= ${qty}`;
        if (!affected) throw new AppError("VALIDATION_ERROR", `Không thể giảm ${qty} "${it.sku}": vượt số lượng có thể bán`);
        if (it.serials.length) {
          const { count } = await tx.serialNumber.updateMany({
            where: { serial: { in: it.serials }, variantId: it.variantId, status: "IN_STOCK" },
            data: { status: "DEFECTIVE" },
          });
          if (count !== qty) throw new AppError("VALIDATION_ERROR", `Serial của "${it.sku}" không có trong kho hoặc không thuộc biến thể này`);
        }
      }
      const v = await tx.productVariant.findUniqueOrThrow({ where: { id: it.variantId }, select: { stock: true } });
      await tx.stockMovement.create({
        data: { variantId: it.variantId, type: r.type, quantity: it.quantity, stockAfter: v.stock, refType: "RECEIPT", refId: id, createdById: actor.id },
      });
    }
    await audit(tx, actor, "receipt.confirm", "StockReceipt", id, { after: { code: r.code } });
  });
}

// ───────── Serial ─────────

export async function availableSerials(variantId: string, take = 200) {
  return db.serialNumber.findMany({ where: { variantId, status: "IN_STOCK" }, orderBy: { createdAt: "asc" }, take, select: { id: true, serial: true } });
}

export async function listSerials(q: { q?: string; status?: string; page?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = 50;
  const where: Prisma.SerialNumberWhereInput = {
    ...(q.q ? { serial: { contains: q.q.trim().toUpperCase() } } : {}),
    ...(q.status ? { status: q.status } : {}),
  };
  const [total, rows] = await Promise.all([
    db.serialNumber.count({ where }),
    db.serialNumber.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        receipt: { select: { id: true, code: true } },
        orderItems: { include: { orderItem: { select: { order: { select: { code: true } } } } } },
        warranty: { select: { endDate: true } },
      },
    }),
  ]);
  return {
    items: rows.map((s) => ({
      id: s.id,
      serial: s.serial,
      status: s.status,
      sku: s.variant.sku,
      productName: `${s.variant.product.name} (${s.variant.name})`,
      receiptCode: s.receipt?.code ?? null,
      receiptId: s.receipt?.id ?? null,
      orderCode: s.orderItems[0]?.orderItem.order.code ?? null,
      warrantyEnd: s.warranty?.endDate ?? null,
      updatedAt: s.updatedAt,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
