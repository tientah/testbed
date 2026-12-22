import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { confirmReceipt, saveReceipt } from "@/server/services/admin/inventory.admin";
import { addItem } from "@/server/services/cart.service";
import { createOrder } from "@/server/services/order.service";
import { transitionOrder } from "@/server/services/order-workflow.service";
import { db, hanoiAddress, makeStaff, makeVariant, resetDb } from "./helpers";

beforeEach(resetDb);

async function expectAppError(p: Promise<unknown>, code: string) {
  const e = await p.then(() => null, (err: unknown) => err);
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).code).toBe(code);
}

async function importSerials(variantId: string, serials: string[], staff: Awaited<ReturnType<typeof makeStaff>>) {
  const r = await saveReceipt(null, { type: "IMPORT", supplierId: null, note: "", items: [{ variantId, quantity: serials.length, unitCost: 900_000, reason: null, serials }] }, staff);
  await confirmReceipt(r.id, staff);
  return r.id;
}

async function placeOrder(variantId: string, qty: number, price: number) {
  const owner = { sessionId: randomUUID() };
  await addItem(owner, variantId, qty);
  const r = await createOrder(
    { idempotencyKey: randomUUID(), email: "khach@example.com", shippingAddress: hanoiAddress, shippingMethod: "STANDARD", paymentMethod: "COD", expectedTotal: price * qty },
    { owner, user: null },
  );
  return db.order.findUniqueOrThrow({ where: { code: r.orderCode }, include: { items: true } });
}

describe("phiếu nhập kho", () => {
  it("xác nhận phiếu nhập: tăng tồn, tạo serial, ghi biến động, cập nhật giá vốn", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ stock: 0, trackSerial: true });
    const id = await importSerials(v.id, ["IMEI0001", "IMEI0002"], staff);
    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ stock: 2, costPrice: 900_000 });
    expect(await db.serialNumber.count({ where: { variantId: v.id, status: "IN_STOCK" } })).toBe(2);
    const mv = await db.stockMovement.findFirstOrThrow({ where: { variantId: v.id } });
    expect(mv).toMatchObject({ type: "IMPORT", quantity: 2, refType: "RECEIPT", refId: id });
    // Không xác nhận lại được
    await expectAppError(confirmReceipt(id, staff), "CONFLICT");
  });

  it("từ chối serial trùng với serial đã có", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ stock: 0, trackSerial: true });
    await importSerials(v.id, ["DUP00001"], staff);
    await expect(importSerials(v.id, ["DUP00001"], staff)).rejects.toBeInstanceOf(AppError);
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(1);
  });
});

describe("xử lý đơn hàng (admin)", () => {
  it("xác nhận → giao (gán serial, trừ kho) → hoàn thành (bảo hành, COD đã thu)", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ stock: 0, price: 1_000_000, trackSerial: true });
    await importSerials(v.id, ["SN000001", "SN000002", "SN000003"], staff);
    const order = await placeOrder(v.id, 2, 1_000_000);
    const who = { actor: { type: "STAFF" as const, role: "SUPER_ADMIN" as const }, userId: staff.id, staff };

    await transitionOrder(order.id, { to: "CONFIRMED" }, who);
    // Thiếu mã vận đơn
    await expectAppError(transitionOrder(order.id, { to: "SHIPPING" }, who), "VALIDATION_ERROR");
    const serials = await db.serialNumber.findMany({ where: { variantId: v.id }, orderBy: { serial: "asc" } });
    // Sai số lượng serial
    await expectAppError(
      transitionOrder(order.id, { to: "SHIPPING", carrier: "GHN", trackingCode: "GHN1", serials: [{ orderItemId: order.items[0].id, serialIds: [serials[0].id] }] }, who),
      "VALIDATION_ERROR",
    );
    await transitionOrder(order.id, { to: "SHIPPING", carrier: "GHN", trackingCode: "GHN1", serials: [{ orderItemId: order.items[0].id, serialIds: [serials[0].id, serials[1].id] }] }, who);
    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ stock: 1, reserved: 0 });
    expect(await db.serialNumber.count({ where: { variantId: v.id, status: "SOLD" } })).toBe(2);

    await transitionOrder(order.id, { to: "COMPLETED" }, who);
    const done = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(done).toMatchObject({ status: "COMPLETED", paymentStatus: "PAID" });
    expect(done.deliveredAt).toBeInstanceOf(Date);
    expect(await db.warranty.count({ where: { orderItemId: order.items[0].id } })).toBe(2);
    expect(await db.payment.count({ where: { orderId: order.id, status: "SUCCESS" } })).toBe(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: v.productId } })).soldCount).toBe(2);
    // Trạng thái cuối: không chuyển tiếp được nữa
    await expectAppError(transitionOrder(order.id, { to: "CANCELLED", reason: "x" }, who), "INVALID_TRANSITION");
  });

  it("giao thất bại → hủy: hàng và serial về kho", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ stock: 0, price: 500_000, trackSerial: true });
    await importSerials(v.id, ["RT000001"], staff);
    const order = await placeOrder(v.id, 1, 500_000);
    const who = { actor: { type: "STAFF" as const, role: "SUPER_ADMIN" as const }, userId: staff.id, staff };
    const serial = await db.serialNumber.findFirstOrThrow({ where: { variantId: v.id } });

    await transitionOrder(order.id, { to: "CONFIRMED" }, who);
    await transitionOrder(order.id, { to: "SHIPPING", carrier: "GHN", trackingCode: "T1", serials: [{ orderItemId: order.items[0].id, serialIds: [serial.id] }] }, who);
    await expectAppError(transitionOrder(order.id, { to: "DELIVERY_FAILED" }, who), "VALIDATION_ERROR");
    await transitionOrder(order.id, { to: "DELIVERY_FAILED", reason: "Khách không nghe máy" }, who);
    await transitionOrder(order.id, { to: "CANCELLED", reason: "Khách không nhận" }, who);

    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ stock: 1, reserved: 0 });
    expect((await db.serialNumber.findUniqueOrThrow({ where: { id: serial.id } })).status).toBe("IN_STOCK");
    expect(await db.orderItemSerial.count()).toBe(0);
    expect(await db.stockMovement.count({ where: { variantId: v.id, type: "CANCEL_RETURN" } })).toBe(1);
  });

  it("hủy đơn chờ xác nhận trả lại hàng đang giữ", async () => {
    const staff = await makeStaff();
    const v = await makeVariant({ stock: 5, price: 300_000 });
    const order = await placeOrder(v.id, 2, 300_000);
    await transitionOrder(order.id, { to: "CANCELLED", reason: "Hết hàng" }, { actor: { type: "STAFF", role: "SUPER_ADMIN" }, userId: staff.id, staff });
    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ stock: 5, reserved: 0 });
    expect(await db.auditLog.count({ where: { entityId: order.id } })).toBe(1);
  });
});
