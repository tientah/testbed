import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { confirmReceipt, saveReceipt } from "@/server/services/admin/inventory.admin";
import { moderateReview } from "@/server/services/admin/content.admin";
import { transitionTicket, createTicket } from "@/server/services/admin/warranty.admin";
import { addItem } from "@/server/services/cart.service";
import { createOrder } from "@/server/services/order.service";
import { transitionOrder } from "@/server/services/order-workflow.service";
import { applyGatewayResult, expireUnpaidOrders, startOnlinePayment } from "@/server/services/payment.service";
import { approveReturn, completeReturn, createReturnRequest, receiveReturn } from "@/server/services/return.service";
import { createReview } from "@/server/services/review.service";
import { db, hanoiAddress, makeStaff, makeVariant, resetDb } from "./helpers";

beforeEach(resetDb);

async function expectAppError(p: Promise<unknown>, code: string) {
  const e = await p.then(() => null, (err: unknown) => err);
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).code).toBe(code);
}

async function makeCustomer() {
  const tag = randomUUID().slice(0, 8);
  return db.user.create({ data: { email: `kh-${tag}@example.com`, name: `Khách ${tag}`, role: "CUSTOMER" } });
}

async function place(variantId: string, qty: number, expectedTotal: number, opts: { userId?: string; voucherCode?: string; paymentMethod?: "COD" | "VNPAY" } = {}) {
  const owner = opts.userId ? { userId: opts.userId } : { sessionId: randomUUID() };
  await addItem(owner, variantId, qty);
  const r = await createOrder(
    { idempotencyKey: randomUUID(), email: "khach@example.com", shippingAddress: hanoiAddress, shippingMethod: "STANDARD", paymentMethod: opts.paymentMethod ?? "COD", expectedTotal, voucherCode: opts.voucherCode },
    { owner, user: opts.userId ? { id: opts.userId } : null } as Parameters<typeof createOrder>[1],
  );
  return db.order.findUniqueOrThrow({ where: { code: r.orderCode }, include: { items: true } });
}

async function voucher(data: Partial<Parameters<typeof db.voucher.create>[0]["data"]> & { code: string; type: string; value: number }) {
  return db.voucher.create({ data: { startsAt: new Date(Date.now() - 1000), endsAt: new Date(Date.now() + 86_400_000), ...data } });
}

describe("voucher", () => {
  it("áp dụng mã FIXED, ghi lượt dùng, chặn khi vượt giới hạn mỗi người", async () => {
    const v = await makeVariant({ price: 6_000_000, stock: 5 });
    const u = await makeCustomer();
    await voucher({ code: "GIAM200K", type: "FIXED", value: 200_000, minOrderValue: 5_000_000, perUserLimit: 1 });
    // ≥ 5 triệu → miễn phí ship mặc định
    const o = await place(v.id, 1, 5_800_000, { userId: u.id, voucherCode: "giam200k" });
    expect(o).toMatchObject({ voucherCode: "GIAM200K", voucherDiscount: 200_000, total: 5_800_000 });
    expect(await db.voucherUsage.count()).toBe(1);
    expect((await db.voucher.findUniqueOrThrow({ where: { code: "GIAM200K" } })).usedCount).toBe(1);
    await expectAppError(place(v.id, 1, 5_800_000, { userId: u.id, voucherCode: "GIAM200K" }), "VOUCHER_INVALID");
  });

  it("từ chối mã chưa đạt giá trị tối thiểu / hết lượt", async () => {
    const v = await makeVariant({ price: 1_000_000, stock: 5 });
    await voucher({ code: "MIN5M", type: "FIXED", value: 100_000, minOrderValue: 5_000_000 });
    await voucher({ code: "HETLUOT", type: "PERCENT", value: 10, usageLimit: 1, usedCount: 1 });
    await expectAppError(place(v.id, 1, 1_000_000, { voucherCode: "MIN5M" }), "VOUCHER_INVALID");
    await expectAppError(place(v.id, 1, 1_000_000, { voucherCode: "HETLUOT" }), "VOUCHER_INVALID");
    // Đơn lỗi không giữ hàng
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(0);
  });
});

describe("thanh toán online", () => {
  it("IPN thành công → PAID; gọi lại → ALREADY; sai số tiền → AMOUNT_MISMATCH", async () => {
    const v = await makeVariant({ price: 6_000_000, stock: 5 });
    const o = await place(v.id, 1, 6_000_000, { paymentMethod: "VNPAY" });
    expect(o.paymentDueAt).toBeInstanceOf(Date);
    const { url } = await startOnlinePayment(o.code, "127.0.0.1");
    const paymentId = url.split("/").at(-1)!;

    expect((await applyGatewayResult({ paymentId, amount: 1, success: true, providerTxnId: "X", raw: {} })).result).toBe("AMOUNT_MISMATCH");
    expect((await applyGatewayResult({ paymentId, amount: 6_000_000, success: true, providerTxnId: "T1", raw: {} })).result).toBe("OK");
    expect((await applyGatewayResult({ paymentId, amount: 6_000_000, success: true, providerTxnId: "T1", raw: {} })).result).toBe("ALREADY");
    expect(await db.order.findUniqueOrThrow({ where: { id: o.id } })).toMatchObject({ paymentStatus: "PAID", status: "PENDING" });
    await expectAppError(startOnlinePayment(o.code, "127.0.0.1"), "CONFLICT");
  });

  it("quá hạn thanh toán → tự hủy và trả hàng giữ chỗ", async () => {
    const v = await makeVariant({ price: 6_000_000, stock: 5 });
    const o = await place(v.id, 2, 12_000_000, { paymentMethod: "VNPAY" });
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(2);
    const codes = await expireUnpaidOrders(new Date(Date.now() + 48 * 3_600_000));
    expect(codes).toContain(o.code);
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("CANCELLED");
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).reserved).toBe(0);
  });
});

async function deliveredOrder(opts: { trackSerial?: boolean; qty?: number } = {}) {
  const staff = await makeStaff();
  const u = await makeCustomer();
  const qty = opts.qty ?? 2;
  const v = await makeVariant({ price: 3_000_000, stock: opts.trackSerial ? 0 : 10, trackSerial: opts.trackSerial });
  if (opts.trackSerial) {
    const r = await saveReceipt(null, { type: "IMPORT", supplierId: null, note: "", items: [{ variantId: v.id, quantity: 3, unitCost: 2_000_000, reason: null, serials: ["RS0001", "RS0002", "RS0003"] }] }, staff);
    await confirmReceipt(r.id, staff);
  }
  const o = await place(v.id, qty, 3_000_000 * qty, { userId: u.id });
  const who = { actor: { type: "STAFF" as const, role: "SUPER_ADMIN" as const }, userId: staff.id, staff };
  await transitionOrder(o.id, { to: "CONFIRMED" }, who);
  const serials = opts.trackSerial ? await db.serialNumber.findMany({ where: { variantId: v.id }, orderBy: { serial: "asc" }, take: qty }) : [];
  await transitionOrder(o.id, { to: "SHIPPING", carrier: "GHN", trackingCode: "GHN1", ...(opts.trackSerial && { serials: [{ orderItemId: o.items[0].id, serialIds: serials.map((s) => s.id) }] }) }, who);
  await transitionOrder(o.id, { to: "COMPLETED" }, who);
  return { staff, u, v, o, serials };
}

describe("đổi trả", () => {
  it("trả 1 trong 2 serial → nhập lại kho, vô hiệu bảo hành, hoàn tiền một phần", async () => {
    const { staff, u, v, o, serials } = await deliveredOrder({ trackSerial: true });
    const rr = await createReturnRequest(u.id, { orderCode: o.code, type: "REFUND", reason: "Lỗi", images: [], items: [{ orderItemId: o.items[0].id, quantity: 1, serialIds: [serials[0].id] }] });
    // Serial đang có yêu cầu mở không được gửi lại
    await expectAppError(createReturnRequest(u.id, { orderCode: o.code, type: "REFUND", reason: "Lỗi", images: [], items: [{ orderItemId: o.items[0].id, quantity: 1, serialIds: [serials[0].id] }] }), "VALIDATION_ERROR");
    await expectAppError(receiveReturn(rr.id, [], staff), "INVALID_TRANSITION");
    await approveReturn(rr.id, staff);
    const item = await db.returnItem.findFirstOrThrow({ where: { returnRequest: { id: rr.id } } });
    await receiveReturn(rr.id, [{ returnItemId: item.id, condition: "RESTOCK" }], staff);
    expect(await db.serialNumber.findUniqueOrThrow({ where: { id: serials[0].id } })).toMatchObject({ status: "IN_STOCK" });
    expect((await db.warranty.findFirstOrThrow({ where: { serialId: serials[0].id } })).isVoid).toBe(true);
    expect((await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(2);

    const res = await completeReturn(rr.id, { refundMethod: "BANK_TRANSFER", refundShipping: false }, staff);
    expect(res.refund).toBe(3_000_000);
    expect(await db.order.findUniqueOrThrow({ where: { id: o.id } })).toMatchObject({ status: "COMPLETED", paymentStatus: "PARTIALLY_REFUNDED" });
  });

  it("đổi hàng toàn bộ → tạo đơn đổi 0đ giữ hàng", async () => {
    const { staff, u, v, o } = await deliveredOrder({ qty: 1 });
    const rr = await createReturnRequest(u.id, { orderCode: o.code, type: "EXCHANGE", reason: "Lỗi", images: [], items: [{ orderItemId: o.items[0].id, quantity: 1 }] });
    await approveReturn(rr.id, staff);
    const item = await db.returnItem.findFirstOrThrow({ where: { returnRequest: { id: rr.id } } });
    await receiveReturn(rr.id, [{ returnItemId: item.id, condition: "DEFECTIVE" }], staff);
    const res = await completeReturn(rr.id, { refundShipping: false }, staff);
    const ex = await db.order.findUniqueOrThrow({ where: { code: res.exchangeCode! }, include: { items: true } });
    expect(ex).toMatchObject({ type: "EXCHANGE", total: 0, status: "PENDING", parentReturnId: rr.id });
    expect(ex.items[0]).toMatchObject({ quantity: 1, unitPrice: 0 });
    // Hàng lỗi không nhập lại; đơn đổi giữ 1
    expect(await db.productVariant.findUniqueOrThrow({ where: { id: v.id } })).toMatchObject({ stock: 9, reserved: 1 });
  });

  it("trả hết sản phẩm → đơn gốc RETURNED, REFUNDED", async () => {
    const { staff, u, o } = await deliveredOrder({ qty: 2 });
    const rr = await createReturnRequest(u.id, { orderCode: o.code, type: "REFUND", reason: "Lỗi", images: [], items: [{ orderItemId: o.items[0].id, quantity: 2 }] });
    await approveReturn(rr.id, staff);
    const item = await db.returnItem.findFirstOrThrow({ where: { returnRequest: { id: rr.id } } });
    await receiveReturn(rr.id, [{ returnItemId: item.id, condition: "RESTOCK" }], staff);
    await completeReturn(rr.id, { refundMethod: "CASH", refundShipping: true }, staff);
    expect(await db.order.findUniqueOrThrow({ where: { id: o.id } })).toMatchObject({ status: "RETURNED", paymentStatus: "REFUNDED" });
  });
});

describe("đánh giá & bảo hành", () => {
  it("chỉ đánh giá sau khi hoàn thành; duyệt cập nhật điểm trung bình", async () => {
    const { staff, u, v, o } = await deliveredOrder({ qty: 1 });
    const r = await createReview(u.id, { orderItemId: o.items[0].id, rating: 4, content: "Máy chạy rất mượt", images: [] });
    await expectAppError(createReview(u.id, { orderItemId: o.items[0].id, rating: 5, content: "Đánh giá lần hai", images: [] }), "CONFLICT");
    await moderateReview(r.id, "APPROVED", staff);
    expect(await db.product.findUniqueOrThrow({ where: { id: v.productId } })).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
  });

  it("phiếu bảo hành đổi máy mới: serial cũ lỗi, bảo hành chuyển sang serial mới", async () => {
    const { staff, serials, v } = await deliveredOrder({ trackSerial: true, qty: 1 });
    const t = await createTicket({ serial: serials[0].serial, customerName: "Khách", customerPhone: "0912345678", issue: "Không lên nguồn", deviceCondition: "", accessories: "", images: [], expectedReturnAt: null }, staff);
    await transitionTicket(t.id, { to: "PROCESSING" }, staff);
    const spare = await db.serialNumber.findFirstOrThrow({ where: { variantId: v.id, status: "IN_STOCK" } });
    await transitionTicket(t.id, { to: "DONE", resolution: "REPLACE", replacementSerialId: spare.id }, staff);
    expect((await db.serialNumber.findUniqueOrThrow({ where: { id: serials[0].id } })).status).toBe("DEFECTIVE");
    expect((await db.serialNumber.findUniqueOrThrow({ where: { id: spare.id } })).status).toBe("SOLD");
    expect((await db.warranty.findFirstOrThrow({ where: { serialId: spare.id } })).isVoid).toBe(false);
  });
});
