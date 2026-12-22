import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { importPriceList } from "@/server/services/admin/report.admin";
import { addItem, getCartView } from "@/server/services/cart.service";
import { createOrder } from "@/server/services/order.service";
import { allocatePreorders, transitionOrder } from "@/server/services/order-workflow.service";
import { applyGatewayResult, startOnlinePayment } from "@/server/services/payment.service";
import { db, hanoiAddress, makeStaff, makeVariant, resetDb } from "./helpers";

beforeEach(resetDb);

async function expectAppError(p: Promise<unknown>, code: string) {
  const e = await p.then(() => null, (err: unknown) => err);
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).code).toBe(code);
}

async function checkout(owner: { sessionId: string }, expectedTotal: number, paymentMethod: "COD" | "VNPAY" = "COD") {
  const r = await createOrder(
    { idempotencyKey: randomUUID(), email: "khach@example.com", shippingAddress: hanoiAddress, shippingMethod: "STANDARD", paymentMethod, expectedTotal },
    { owner, user: null },
  );
  return db.order.findUniqueOrThrow({ where: { code: r.orderCode }, include: { items: true } });
}

async function flash(variantId: string, salePrice: number, quota: number) {
  return db.flashSale.create({
    data: { name: "Sale", startsAt: new Date(Date.now() - 1000), endsAt: new Date(Date.now() + 3_600_000), items: { create: { variantId, salePrice, quota } } },
    include: { items: true },
  });
}

describe("flash sale", () => {
  it("áp giá sale khi còn suất, trừ suất khi đặt và trả suất khi hủy", async () => {
    const v = await makeVariant({ price: 10_000_000, stock: 10 });
    const fs = await flash(v.id, 8_000_000, 2);
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 2);
    const view = await getCartView(owner);
    expect(view.items[0]).toMatchObject({ price: 8_000_000, isSale: true });
    expect(view.summary.subtotal).toBe(16_000_000);

    const o = await checkout(owner, 16_000_000);
    expect(o.items[0]).toMatchObject({ unitPrice: 8_000_000, flashSaleItemId: fs.items[0].id });
    expect((await db.flashSaleItem.findUniqueOrThrow({ where: { id: fs.items[0].id } })).soldCount).toBe(2);

    // Hết suất → giá thường
    const owner2 = { sessionId: randomUUID() };
    await addItem(owner2, v.id, 1);
    expect((await getCartView(owner2)).items[0]).toMatchObject({ price: 10_000_000, isSale: false });

    await transitionOrder(o.id, { to: "CANCELLED", reason: "Khách đổi ý" }, { actor: { type: "CUSTOMER" }, userId: null });
    expect((await db.flashSaleItem.findUniqueOrThrow({ where: { id: fs.items[0].id } })).soldCount).toBe(0);
  });
});

describe("combo", () => {
  it("giảm sản phẩm mua kèm, tối đa bằng số lượng sản phẩm chính", async () => {
    const main = await makeVariant({ price: 20_000_000, stock: 5 });
    const acc = await makeVariant({ price: 1_000_000, stock: 5 });
    await db.combo.create({ data: { name: "Mua kèm", mainProductId: main.productId, items: { create: { productId: acc.productId, discountAmount: 300_000 } } } });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, main.id, 1);
    await addItem(owner, acc.id, 2);
    const view = await getCartView(owner);
    expect(view.summary.comboDiscount).toBe(300_000);
    const o = await checkout(owner, 22_000_000 - 300_000);
    expect(o.comboDiscount).toBe(300_000);
  });
});

describe("đặt trước", () => {
  it("không giữ hàng khi đặt; cọc online; phân bổ khi hàng về; thu phần còn lại khi giao", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ price: 30_000_000, stock: 0, preorder: true, depositPercent: 20 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 1);
    const view = await getCartView(owner);
    expect(view.preorder).toMatchObject({ valid: true, deposit: 6_000_000 });

    await expectAppError(checkout(owner, 30_000_000, "COD"), "VALIDATION_ERROR");
    const o = await checkout(owner, 30_000_000, "VNPAY");
    expect(o).toMatchObject({ type: "PREORDER", depositAmount: 6_000_000 });
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(0);

    const { url } = await startOnlinePayment(o.code, "127.0.0.1");
    expect((await db.payment.findFirstOrThrow({ where: { orderId: o.id } })).amount).toBe(6_000_000);
    await applyGatewayResult({ paymentId: url.split("/").at(-1)!, amount: 6_000_000, success: true, providerTxnId: "T", raw: {} });

    // Chưa có hàng → chưa phân bổ được
    expect((await allocatePreorders(v.id, staff)).confirmed).toEqual([]);
    await db.productVariant.update({ where: { id: v.id }, data: { stock: 1 } });
    expect((await allocatePreorders(v.id, staff)).confirmed).toEqual([o.code]);
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(1);

    const who = { actor: { type: "STAFF" as const, role: "SUPER_ADMIN" as const }, userId: staff.id, staff };
    await transitionOrder(o.id, { to: "SHIPPING", carrier: "GHN", trackingCode: "X1" }, who);
    await transitionOrder(o.id, { to: "COMPLETED" }, who);
    const cod = await db.payment.findFirstOrThrow({ where: { orderId: o.id, method: "COD" } });
    expect(cod.amount).toBe(24_000_000);
  });
});

describe("nhập bảng giá CSV", () => {
  it("kiểm tra trước, báo lỗi theo dòng, áp dụng khi hợp lệ", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ price: 1_000_000 });
    const bad = await importPriceList(`SKU,Giá bán\n${v.sku},abc\nKHONGCO,5\n`, staff, false);
    expect(bad.errors.map((e) => e.line)).toEqual([2, 3]);
    expect(bad.applied).toBe(false);
    const ok = await importPriceList(`SKU,Giá bán,Giá gốc (gạch ngang)\n${v.sku},"900.000",1200000\n`, staff, false);
    expect(ok).toMatchObject({ changes: 1, applied: true });
    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ price: 900_000, compareAtPrice: 1_200_000 });
  });
});
