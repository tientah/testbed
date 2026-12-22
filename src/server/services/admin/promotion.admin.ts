/** Admin: Flash sale (AD-52), Combo mua kèm (AD-53), phân bổ hàng đặt trước */
import "server-only";
import { AppError } from "@/lib/errors";
import type { ComboInput, FlashSaleInput } from "@/lib/validators/admin-promotion";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

export async function listFlashSales() {
  const rows = await db.flashSale.findMany({
    orderBy: { startsAt: "desc" },
    include: { items: { include: { variant: { select: { sku: true, name: true, price: true, product: { select: { name: true } } } } } } },
  });
  return rows.map((f) => ({
    id: f.id,
    name: f.name,
    startsAt: f.startsAt,
    endsAt: f.endsAt,
    isActive: f.isActive,
    items: f.items.map((i) => ({ variantId: i.variantId, salePrice: i.salePrice, quota: i.quota, soldCount: i.soldCount, sku: i.variant.sku, label: `${i.variant.product.name} (${i.variant.name})`, price: i.variant.price })),
  }));
}

export async function saveFlashSale(id: string | null, input: FlashSaleInput, actor: Actor) {
  const variants = await db.productVariant.findMany({ where: { id: { in: input.items.map((i) => i.variantId) } }, select: { id: true, price: true, sku: true } });
  for (const it of input.items) {
    const v = variants.find((x) => x.id === it.variantId);
    if (!v) throw new AppError("VALIDATION_ERROR", "Biến thể không tồn tại");
    if (it.salePrice >= v.price) throw new AppError("VALIDATION_ERROR", `Giá sale của ${v.sku} phải thấp hơn giá bán (${v.price.toLocaleString("vi-VN")}đ)`, { field: "items" });
  }
  return db.$transaction(async (tx) => {
    const before = id ? await tx.flashSale.findUnique({ where: { id }, include: { items: true } }) : null;
    if (id && !before) throw new AppError("NOT_FOUND", "Không tìm thấy chương trình");
    const data = { name: input.name, startsAt: input.startsAt, endsAt: input.endsAt, isActive: input.isActive };
    const fs = id ? await tx.flashSale.update({ where: { id }, data }) : await tx.flashSale.create({ data });
    // Giữ soldCount của biến thể đã có; suất không được nhỏ hơn số đã bán
    const keep = new Set(input.items.map((i) => i.variantId));
    await tx.flashSaleItem.deleteMany({ where: { flashSaleId: fs.id, variantId: { notIn: [...keep] }, soldCount: 0 } });
    for (const it of input.items) {
      const old = before?.items.find((x) => x.variantId === it.variantId);
      if (old && it.quota < old.soldCount) throw new AppError("VALIDATION_ERROR", `Số suất không được nhỏ hơn số đã bán (${old.soldCount})`, { field: "items" });
      await tx.flashSaleItem.upsert({
        where: { flashSaleId_variantId: { flashSaleId: fs.id, variantId: it.variantId } },
        create: { flashSaleId: fs.id, variantId: it.variantId, salePrice: it.salePrice, quota: it.quota },
        update: { salePrice: it.salePrice, quota: it.quota },
      });
    }
    await audit(tx, actor, id ? "flash_sale.update" : "flash_sale.create", "FlashSale", fs.id, { before, after: input });
    return { id: fs.id };
  });
}

export async function deleteFlashSale(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const f = await tx.flashSale.findUnique({ where: { id }, include: { items: { select: { soldCount: true } } } });
    if (!f) throw new AppError("NOT_FOUND", "Không tìm thấy chương trình");
    if (f.items.some((i) => i.soldCount > 0)) {
      await tx.flashSale.update({ where: { id }, data: { isActive: false } });
    } else {
      await tx.flashSale.delete({ where: { id } });
    }
    await audit(tx, actor, "flash_sale.delete", "FlashSale", id, { before: { name: f.name } });
  });
}

export async function listCombos() {
  const rows = await db.combo.findMany({
    orderBy: { createdAt: "desc" },
    include: { mainProduct: { select: { name: true } }, items: { include: { product: { select: { name: true } } } } },
  });
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    mainProductId: c.mainProductId,
    mainProductName: c.mainProduct.name,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    isActive: c.isActive,
    items: c.items.map((i) => ({ productId: i.productId, productName: i.product.name, discountAmount: i.discountAmount })),
  }));
}

export async function saveCombo(id: string | null, input: ComboInput, actor: Actor) {
  return db.$transaction(async (tx) => {
    const before = id ? await tx.combo.findUnique({ where: { id }, include: { items: true } }) : null;
    if (id && !before) throw new AppError("NOT_FOUND", "Không tìm thấy combo");
    const data = { name: input.name, mainProductId: input.mainProductId, startsAt: input.startsAt, endsAt: input.endsAt, isActive: input.isActive };
    const c = id ? await tx.combo.update({ where: { id }, data }) : await tx.combo.create({ data });
    await tx.comboItem.deleteMany({ where: { comboId: c.id } });
    await tx.comboItem.createMany({ data: input.items.map((i) => ({ comboId: c.id, productId: i.productId, discountAmount: i.discountAmount })) });
    await audit(tx, actor, id ? "combo.update" : "combo.create", "Combo", c.id, { before, after: input });
    return { id: c.id };
  });
}

export async function deleteCombo(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const c = await tx.combo.findUnique({ where: { id } });
    if (!c) throw new AppError("NOT_FOUND", "Không tìm thấy combo");
    await tx.combo.delete({ where: { id } });
    await audit(tx, actor, "combo.delete", "Combo", id, { before: { name: c.name } });
  });
}

/** Biến thể có đơn đặt trước đang chờ hàng */
export async function preorderQueue() {
  const items = await db.orderItem.findMany({
    where: { order: { type: "PREORDER", status: "PENDING" } },
    include: { order: { select: { code: true, paymentStatus: true, createdAt: true, depositAmount: true } }, variant: { select: { id: true, sku: true, stock: true, reserved: true } } },
    orderBy: { order: { createdAt: "asc" } },
  });
  const map = new Map<string, { variantId: string; sku: string; label: string; available: number; paidQty: number; unpaidQty: number; orders: { code: string; quantity: number; paid: boolean; createdAt: Date }[] }>();
  for (const it of items) {
    if (!it.variant) continue;
    const g = map.get(it.variant.id) ?? { variantId: it.variant.id, sku: it.variant.sku, label: `${it.productName} (${it.variantName})`, available: it.variant.stock - it.variant.reserved, paidQty: 0, unpaidQty: 0, orders: [] };
    const paid = it.order.paymentStatus === "PAID";
    if (paid) g.paidQty += it.quantity;
    else g.unpaidQty += it.quantity;
    g.orders.push({ code: it.order.code, quantity: it.quantity, paid, createdAt: it.order.createdAt });
    map.set(it.variant.id, g);
  }
  return [...map.values()];
}

