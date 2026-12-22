import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { addItem, getCartView, mergeGuestCart } from "@/server/services/cart.service";
import { cancelMyOrder, createOrder } from "@/server/services/order.service";
import { db, hanoiAddress, makeVariant, resetDb } from "./helpers";

const checkout = (expectedTotal: number, extra: Record<string, unknown> = {}) => ({
  idempotencyKey: randomUUID(),
  email: "khach@example.com",
  shippingAddress: hanoiAddress,
  shippingMethod: "STANDARD" as const,
  paymentMethod: "COD" as const,
  expectedTotal,
  ...extra,
});

async function expectAppError(p: Promise<unknown>, code: string) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).code).toBe(code);
  return e as AppError;
}

beforeEach(resetDb);

describe("createOrder", () => {
  it("tạo đơn COD: giữ hàng, lưu snapshot, xóa khỏi giỏ", async () => {
    const v = await makeVariant({ price: 1_000_000, stock: 5 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 2);

    // 2.000.000 ≥ ngưỡng 500k → miễn phí ship
    const r = await createOrder(checkout(2_000_000), { owner, user: null });
    expect(r.orderCode).toMatch(/^SN\d{6}[A-Z2-9]{5}$/);

    const order = await db.order.findUniqueOrThrow({ where: { code: r.orderCode }, include: { items: true, statusHistory: true } });
    expect(order).toMatchObject({ status: "PENDING", paymentStatus: "UNPAID", subtotal: 2_000_000, shippingFee: 0, total: 2_000_000 });
    expect(order.items[0]).toMatchObject({ unitPrice: 1_000_000, quantity: 2, lineTotal: 2_000_000, sku: v.sku });
    expect(order.statusHistory).toHaveLength(1);
    expect(JSON.parse(order.shippingAddress)).toMatchObject({ provinceName: "Thành phố Hà Nội", wardName: "Phường Ba Đình" });

    const after = await db.productVariant.findUniqueOrThrow({ where: { id: v.id } });
    expect(after).toMatchObject({ stock: 5, reserved: 2 });
    expect((await getCartView(owner)).items).toHaveLength(0);
  });

  it("đơn nhỏ ở tỉnh khác tính phí ship", async () => {
    const v = await makeVariant({ price: 200_000 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 1);
    const r = await createOrder(
      checkout(235_000, { shippingAddress: { ...hanoiAddress, provinceCode: "48", wardCode: (await firstWard("48")) } }),
      { owner, user: null },
    );
    expect((await db.order.findUniqueOrThrow({ where: { code: r.orderCode } })).shippingFee).toBe(35_000);
  });

  it("giá thay đổi → PRICE_CHANGED kèm bảng tính mới, không tạo đơn", async () => {
    const v = await makeVariant({ price: 1_000_000 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 1);
    await db.productVariant.update({ where: { id: v.id }, data: { price: 900_000 } });

    const e = await expectAppError(createOrder(checkout(1_000_000), { owner, user: null }), "PRICE_CHANGED");
    expect((e.details as { summary: { total: number } }).summary.total).toBe(900_000);
    expect(await db.order.count()).toBe(0);
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(0);
  });

  it("gửi lại cùng idempotencyKey → trả về đơn cũ, không tạo đơn mới", async () => {
    const v = await makeVariant();
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 1);
    const input = checkout(1_000_000);
    const a = await createOrder(input, { owner, user: null });
    const b = await createOrder(input, { owner, user: null });
    expect(b).toMatchObject({ orderCode: a.orderCode, reused: true });
    expect(await db.order.count()).toBe(1);
  });

  it("hai khách cùng đặt chiếc cuối cùng → chỉ một đơn thành công", async () => {
    const v = await makeVariant({ stock: 1 });
    const owners = [{ sessionId: randomUUID() }, { sessionId: randomUUID() }];
    for (const o of owners) await addItem(o, v.id, 1);

    const results = await Promise.allSettled(owners.map((owner) => createOrder(checkout(1_000_000), { owner, user: null })));
    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect((failed[0].reason as AppError).code).toBe("OUT_OF_STOCK");

    const after = await db.productVariant.findUniqueOrThrow({ where: { id: v.id } });
    expect(after.reserved).toBe(1);
    expect(await db.order.count()).toBe(1);
  });

  it("COD vượt hạn mức 50 triệu bị từ chối", async () => {
    const v = await makeVariant({ price: 26_000_000, stock: 5 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 2);
    await expectAppError(createOrder(checkout(52_000_000), { owner, user: null }), "VALIDATION_ERROR");
  });

  it("khách vãng lai phải có email; phương thức đang tắt bị từ chối", async () => {
    const v = await makeVariant();
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 1);
    await expectAppError(createOrder(checkout(1_000_000, { email: undefined }), { owner, user: null }), "VALIDATION_ERROR");
    const def = (await import("@/lib/settings")).DEFAULT_SETTINGS.payment;
    await db.setting.create({ data: { key: "payment", value: JSON.stringify({ ...def, vnpay: { enabled: false } }) } });
    await expectAppError(createOrder(checkout(1_000_000, { paymentMethod: "VNPAY" }), { owner, user: null }), "VALIDATION_ERROR");
  });

  it("giỏ trống / sản phẩm đã ẩn", async () => {
    const owner = { sessionId: randomUUID() };
    await expectAppError(createOrder(checkout(0), { owner, user: null }), "VALIDATION_ERROR");
    const v = await makeVariant();
    await addItem(owner, v.id, 1);
    await db.product.update({ where: { id: v.productId }, data: { status: "HIDDEN" } });
    await expectAppError(createOrder(checkout(1_000_000), { owner, user: null }), "OUT_OF_STOCK");
  });
});

describe("cancelMyOrder", () => {
  it("hủy đơn PENDING → nhả hàng đang giữ, ghi lịch sử; không hủy lại được", async () => {
    const user = await db.user.create({ data: { email: "a@example.com", name: "A" } });
    const v = await makeVariant({ stock: 3 });
    const owner = { userId: user.id };
    await addItem(owner, v.id, 2);
    const { orderCode } = await createOrder(checkout(2_000_000), { owner, user });

    await cancelMyOrder(user.id, orderCode, "Không còn nhu cầu mua");
    const o = await db.order.findUniqueOrThrow({ where: { code: orderCode }, include: { statusHistory: true } });
    expect(o.status).toBe("CANCELLED");
    expect(o.statusHistory.map((h) => h.toStatus)).toEqual(["PENDING", "CANCELLED"]);
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(0);

    await expectAppError(cancelMyOrder(user.id, orderCode, "x lần 2"), "INVALID_TRANSITION");
  });

  it("không hủy được đơn đang giao hoặc đơn của người khác", async () => {
    const [a, b] = await Promise.all([
      db.user.create({ data: { email: "a@example.com", name: "A" } }),
      db.user.create({ data: { email: "b@example.com", name: "B" } }),
    ]);
    const v = await makeVariant();
    await addItem({ userId: a.id }, v.id, 1);
    const { orderCode } = await createOrder(checkout(1_000_000), { owner: { userId: a.id }, user: a });

    await expectAppError(cancelMyOrder(b.id, orderCode, "đơn của người khác"), "NOT_FOUND");
    await db.order.update({ where: { code: orderCode }, data: { status: "SHIPPING" } });
    await expectAppError(cancelMyOrder(a.id, orderCode, "đang giao rồi"), "INVALID_TRANSITION");
  });
});

describe("giỏ hàng", () => {
  it("gộp giỏ khách vãng lai vào giỏ tài khoản, không vượt giới hạn 5", async () => {
    const user = await db.user.create({ data: { email: "a@example.com", name: "A" } });
    const v = await makeVariant({ stock: 20 });
    const guest = { sessionId: randomUUID() };
    await addItem(guest, v.id, 3);
    await addItem({ userId: user.id }, v.id, 4);

    await mergeGuestCart(guest.sessionId, user.id);
    const view = await getCartView({ userId: user.id });
    expect(view.items).toHaveLength(1);
    expect(view.items[0].quantity).toBe(5);
    expect(await db.cart.findUnique({ where: { sessionId: guest.sessionId } })).toBeNull();
  });

  it("báo giá thay đổi một lần và giảm số lượng khi tồn kho không đủ", async () => {
    const v = await makeVariant({ price: 1_000_000, stock: 5 });
    const owner = { sessionId: randomUUID() };
    await addItem(owner, v.id, 4);
    await db.productVariant.update({ where: { id: v.id }, data: { price: 1_100_000 } });

    let view = await getCartView(owner);
    expect(view.items[0]).toMatchObject({ issue: "PRICE_CHANGED", previousPrice: 1_000_000 });
    view = await getCartView(owner);
    expect(view.items[0].issue).toBeNull();

    await db.productVariant.update({ where: { id: v.id }, data: { stock: 2 } });
    view = await getCartView(owner);
    expect(view.items[0]).toMatchObject({ issue: "QTY_REDUCED", quantity: 2 });
    expect(view.summary.subtotal).toBe(2_200_000);
  });

  it("không thêm quá tồn kho hoặc quá 5 chiếc", async () => {
    const v = await makeVariant({ stock: 2 });
    const owner = { sessionId: randomUUID() };
    await expectAppError(addItem(owner, v.id, 3), "OUT_OF_STOCK");
    const w = await makeVariant({ stock: 50 });
    await expectAppError(addItem(owner, w.id, 6), "VALIDATION_ERROR");
  });
});

async function firstWard(provinceCode: string) {
  const units = (await import("../../data/vn-units.json")).default as { code: string; wards: { code: string }[] }[];
  return units.find((p) => p.code === provinceCode)!.wards[0].code;
}
