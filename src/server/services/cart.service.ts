/**
 * Giỏ hàng — FE-30. Giỏ chỉ lưu variantId + quantity; giá luôn tính lại khi hiển thị.
 */
import "server-only";
import { AppError } from "@/lib/errors";
import type { CartItemIssue, CartItemView, CartView } from "@/lib/cart-types";
import { preorderDeposit, priceOrder } from "@/lib/pricing";
import { categoryAncestors, pricingAdjustments } from "./pricing-context";
import { resolveVoucher, type ResolvedVoucher } from "./voucher.service";
import type { ShippingMethod } from "@/lib/constants";
import type { Prisma } from "@/generated/prisma/client";
import { db, type Db } from "@/server/db";
import { getSetting } from "./settings.service";

export type CartOwner = { userId: string } | { sessionId: string };

const ownerWhere = (o: CartOwner) => ("userId" in o ? { userId: o.userId } : { sessionId: o.sessionId });

export type { CartItemIssue, CartItemView, CartView };

const itemInclude = {
  variant: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          deletedAt: true,
          preorder: true,
          preorderEta: true,
          preorderDepositType: true,
          preorderDepositValue: true,
          warrantyMonths: true,
          categoryId: true,
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } },
        },
      },
    },
  },
} satisfies Prisma.CartItemInclude;

async function maxQtyPerVariant(): Promise<number> {
  return (await getSetting("order")).maxQtyPerVariant;
}

/** Biến thể còn bán không (sản phẩm đang bán, biến thể bật). Pre-order bán khi chưa có hàng. */
function isSellable(v: { isActive: boolean; product: { status: string; deletedAt: Date | null; preorder: boolean } }) {
  return v.isActive && v.product.status === "ACTIVE" && !v.product.deletedAt;
}

async function findCart(owner: CartOwner, client: Db = db) {
  return client.cart.findUnique({ where: ownerWhere(owner), select: { id: true } });
}

async function getOrCreateCart(owner: CartOwner, client: Db = db) {
  return client.cart.upsert({ where: ownerWhere(owner), create: ownerWhere(owner), update: {}, select: { id: true } });
}

/**
 * Gộp giỏ khách vãng lai vào giỏ tài khoản: cộng dồn số lượng (không vượt tồn kho và giới hạn),
 * rồi xóa giỏ khách.
 */
export async function mergeGuestCart(sessionId: string, userId: string): Promise<void> {
  const limit = await maxQtyPerVariant();
  await db.$transaction(async (tx) => {
    const guest = await tx.cart.findUnique({
      where: { sessionId },
      include: { items: { include: { variant: { select: { stock: true, reserved: true } } } } },
    });
    if (!guest) return;
    if (guest.items.length) {
      const target = await getOrCreateCart({ userId }, tx);
      for (const item of guest.items) {
        const cap = Math.max(1, Math.min(limit, item.variant.stock - item.variant.reserved));
        const existing = await tx.cartItem.findUnique({ where: { cartId_variantId: { cartId: target.id, variantId: item.variantId } } });
        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId: target.id, variantId: item.variantId } },
          create: { cartId: target.id, variantId: item.variantId, quantity: Math.min(item.quantity, cap), lastSeenPrice: item.lastSeenPrice },
          update: { quantity: Math.min((existing?.quantity ?? 0) + item.quantity, cap), selected: true },
        });
      }
    }
    await tx.cart.delete({ where: { id: guest.id } });
  });
}

export async function getCartView(
  owner: CartOwner | null,
  shipping?: { provinceCode?: string | null; method?: ShippingMethod; voucherCode?: string | null; phone?: string | null },
): Promise<CartView> {
  const [limit, shippingSettings, ancestors] = await Promise.all([maxQtyPerVariant(), getSetting("shipping"), categoryAncestors()]);
  const cart = owner
    ? await db.cart.findUnique({
        where: ownerWhere(owner),
        include: { items: { include: itemInclude, orderBy: { createdAt: "desc" } } },
      })
    : null;

  const items: CartItemView[] = [];
  for (const item of cart?.items ?? []) {
    const v = item.variant;
    const available = v.product.preorder ? limit : Math.max(0, v.stock - v.reserved);
    const sellable = isSellable(v);
    const maxQuantity = Math.min(limit, available);
    let quantity = item.quantity;
    let issue: CartItemIssue | null = null;
    let previousPrice: number | null = null;

    if (!sellable) issue = "UNAVAILABLE";
    else if (available === 0) issue = "OUT_OF_STOCK";
    else if (quantity > maxQuantity) {
      quantity = maxQuantity;
      issue = "QTY_REDUCED";
    } else if (item.lastSeenPrice !== null && item.lastSeenPrice !== v.price) {
      issue = "PRICE_CHANGED";
      previousPrice = item.lastSeenPrice;
    }

    // Cập nhật để cảnh báo chỉ hiện một lần
    if (quantity !== item.quantity || item.lastSeenPrice !== v.price) {
      await db.cartItem.update({ where: { id: item.id }, data: { quantity, lastSeenPrice: v.price } });
    }

    items.push({
      id: item.id,
      variantId: v.id,
      productId: v.product.id,
      productName: v.product.name,
      productSlug: v.product.slug,
      variantName: v.name,
      sku: v.sku,
      imageUrl: v.imageUrl ?? v.product.images[0]?.url ?? null,
      price: v.price,
      compareAtPrice: v.compareAtPrice && v.compareAtPrice > v.price ? v.compareAtPrice : null,
      quantity,
      maxQuantity,
      available,
      selected: item.selected,
      purchasable: sellable && available > 0,
      issue,
      previousPrice,
      warrantyMonths: v.product.warrantyMonths,
      categoryId: v.product.categoryId,
      preorder: v.product.preorder ? { eta: v.product.preorderEta, depositType: v.product.preorderDepositType, depositValue: v.product.preorderDepositValue } : null,
      isSale: false,
    });
  }

  // Flash sale / combo: giá hiển thị = giá thực tế
  const basePrice = new Map(items.map((i) => [i.variantId, i.price]));
  const adj = await pricingAdjustments(items.map((i) => ({ variantId: i.variantId, productId: i.productId, basePrice: i.price, quantity: i.quantity })));
  for (const i of items) {
    const a = adj.get(i.variantId);
    if (a?.isSale) {
      i.compareAtPrice = Math.max(i.compareAtPrice ?? 0, i.price);
      i.price = a.unitPrice;
      i.isSale = true;
    }
  }
  const chosen = items.filter((i) => i.selected && i.purchasable);
  // Combo tính lại theo các dòng ĐƯỢC CHỌN
  const chosenAdj = await pricingAdjustments(chosen.map((i) => ({ variantId: i.variantId, productId: i.productId, basePrice: basePrice.get(i.variantId)!, quantity: i.quantity })));
  const preorderLines = chosen.filter((i) => i.preorder);
  let voucher: ResolvedVoucher | null = null;
  let voucherError: string | null = null;
  if (shipping?.voucherCode) {
    try {
      voucher = await resolveVoucher(shipping.voucherCode, { userId: owner && "userId" in owner ? owner.userId : null, phone: shipping.phone });
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      voucherError = e.message;
    }
  }
  const summary = priceOrder({
    lines: chosen.map((i) => ({
      key: i.variantId,
      unitPrice: i.price,
      quantity: i.quantity,
      productId: i.productId,
      categoryIds: ancestors.get(i.categoryId) ?? [i.categoryId],
      isSale: i.isSale,
      comboDiscount: chosenAdj.get(i.variantId)?.comboDiscount ?? 0,
    })),
    shipping: { settings: shippingSettings, provinceCode: shipping?.provinceCode, method: shipping?.method ?? "STANDARD" },
    voucher: voucher?.rule,
  });
  if (voucherError) summary.voucherError = voucherError;
  const po = preorderLines[0]?.preorder;
  const preorder =
    preorderLines.length === 0
      ? null
      : {
          valid: chosen.length === 1,
          eta: po?.eta ?? null,
          deposit: preorderDeposit(summary.total, preorderLines[0].quantity, po?.depositType ?? null, po?.depositValue ?? null),
        };

  return {
    items,
    summary,
    selectedCount: chosen.length,
    preorder,
    totalQuantity: items.reduce((n, i) => n + i.quantity, 0),
    maxQtyPerVariant: limit,
  };
}

/** Số lượng hiển thị trên icon giỏ hàng */
export async function getCartCount(owner: CartOwner | null): Promise<number> {
  if (!owner) return 0;
  const r = await db.cartItem.aggregate({ where: { cart: ownerWhere(owner) }, _sum: { quantity: true } });
  return r._sum.quantity ?? 0;
}

export async function addItem(owner: CartOwner, variantId: string, quantity: number): Promise<void> {
  const limit = await maxQtyPerVariant();
  const variant = await db.productVariant.findUnique({ where: { id: variantId }, include: { product: true } });
  if (!variant || !isSellable(variant)) throw new AppError("NOT_FOUND", "Sản phẩm không còn kinh doanh");
  const available = variant.product.preorder ? limit : variant.stock - variant.reserved;
  if (available <= 0) throw new AppError("OUT_OF_STOCK", "Sản phẩm đã hết hàng");

  await db.$transaction(async (tx) => {
    const cart = await getOrCreateCart(owner, tx);
    const existing = await tx.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId } } });
    const next = (existing?.quantity ?? 0) + quantity;
    if (next > limit) {
      throw new AppError("VALIDATION_ERROR", `Mỗi sản phẩm chỉ mua tối đa ${limit} chiếc trong một đơn`);
    }
    if (next > available) {
      throw new AppError("OUT_OF_STOCK", `Chỉ còn ${available} sản phẩm`, { available });
    }
    await tx.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      create: { cartId: cart.id, variantId, quantity: next, lastSeenPrice: variant.price },
      update: { quantity: next, selected: true, lastSeenPrice: variant.price },
    });
    await tx.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
  });
}

/** Thêm nhiều sản phẩm (mua lại đơn cũ). Dòng lỗi được bỏ qua và báo lại. */
export async function addItems(owner: CartOwner, items: { variantId: string; quantity: number }[]) {
  const failed: { variantId: string; message: string }[] = [];
  let added = 0;
  for (const it of items) {
    try {
      await addItem(owner, it.variantId, it.quantity);
      added++;
    } catch (e) {
      if (e instanceof AppError) failed.push({ variantId: it.variantId, message: e.message });
      else throw e;
    }
  }
  return { added, failed };
}

async function ownedItem(owner: CartOwner, itemId: string) {
  const item = await db.cartItem.findFirst({
    where: { id: itemId, cart: ownerWhere(owner) },
    include: { variant: { include: { product: true } } },
  });
  if (!item) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm trong giỏ");
  return item;
}

export async function updateItem(owner: CartOwner, itemId: string, data: { quantity?: number; selected?: boolean }) {
  const item = await ownedItem(owner, itemId);
  if (data.quantity !== undefined) {
    const limit = await maxQtyPerVariant();
    const available = item.variant.product.preorder ? limit : item.variant.stock - item.variant.reserved;
    if (data.quantity > limit) throw new AppError("VALIDATION_ERROR", `Mỗi sản phẩm chỉ mua tối đa ${limit} chiếc trong một đơn`);
    if (data.quantity > available) throw new AppError("OUT_OF_STOCK", `Chỉ còn ${Math.max(0, available)} sản phẩm`, { available });
  }
  await db.cartItem.update({ where: { id: itemId }, data });
}

export async function setAllSelected(owner: CartOwner, selected: boolean) {
  await db.cartItem.updateMany({ where: { cart: ownerWhere(owner) }, data: { selected } });
}

export async function removeItem(owner: CartOwner, itemId: string) {
  await ownedItem(owner, itemId);
  await db.cartItem.delete({ where: { id: itemId } });
}

export { findCart };
