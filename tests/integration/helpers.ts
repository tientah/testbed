import { randomUUID } from "node:crypto";
import { db } from "@/server/db";

/** Xóa dữ liệu các bảng mà test có thể tạo ra (bảng con trước) */
export async function resetDb() {
  await db.order.updateMany({ data: { parentReturnId: null } });
  await db.warrantyTicketHistory.deleteMany();
  await db.warrantyTicket.deleteMany();
  await db.refund.deleteMany();
  await db.returnItem.deleteMany();
  await db.returnRequest.deleteMany();
  await db.review.deleteMany();
  await db.question.deleteMany();
  await db.wishlist.deleteMany();
  await db.voucherUsage.deleteMany();
  await db.flashSaleItem.deleteMany();
  await db.flashSale.deleteMany();
  await db.comboItem.deleteMany();
  await db.combo.deleteMany();
  await db.installmentRequest.deleteMany();
  await db.warranty.deleteMany();
  await db.orderItemSerial.deleteMany();
  await db.payment.deleteMany();
  await db.notification.deleteMany();
  await db.auditLog.deleteMany();
  await db.stockMovement.deleteMany();
  await db.serialNumber.deleteMany();
  await db.stockReceiptItem.deleteMany();
  await db.stockReceipt.deleteMany();
  await db.supplier.deleteMany();
  await db.idempotencyKey.deleteMany();
  await db.orderStatusHistory.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.voucher.deleteMany();
  await db.cartItem.deleteMany();
  await db.cart.deleteMany();
  await db.variantOptionValue.deleteMany();
  await db.productVariant.deleteMany();
  await db.productImage.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.brand.deleteMany();
  await db.setting.deleteMany();
  await db.rateLimit.deleteMany();
  await db.address.deleteMany();
  await db.user.deleteMany();
}

/** Tạo 1 sản phẩm có 1 biến thể */
export async function makeVariant(opts: { price?: number; stock?: number; status?: string; trackSerial?: boolean; preorder?: boolean; depositPercent?: number } = {}) {
  const tag = randomUUID().slice(0, 8);
  const brand = await db.brand.create({ data: { name: `Brand ${tag}`, slug: `brand-${tag}` } });
  const category = await db.category.create({ data: { name: `Cat ${tag}`, slug: `cat-${tag}` } });
  const product = await db.product.create({
    data: {
      name: `Sản phẩm ${tag}`,
      slug: `san-pham-${tag}`,
      brandId: brand.id,
      categoryId: category.id,
      status: opts.status ?? "ACTIVE",
      warrantyMonths: 12,
      trackSerial: opts.trackSerial ?? false,
      preorder: opts.preorder ?? false,
      preorderDepositType: opts.depositPercent ? "PERCENT" : null,
      preorderDepositValue: opts.depositPercent ?? null,
    },
  });
  return db.productVariant.create({
    data: { productId: product.id, sku: `SKU-${tag}`, name: "Mặc định", price: opts.price ?? 1_000_000, stock: opts.stock ?? 10 },
  });
}

export const hanoiAddress = {
  fullName: "Nguyễn Văn Test",
  phone: "0912345678",
  provinceCode: "01",
  wardCode: "00004",
  street: "1 Điện Biên Phủ",
};

export { db };

/** Nhân viên dùng làm actor cho thao tác admin */
export async function makeStaff(role = "SUPER_ADMIN") {
  const tag = randomUUID().slice(0, 8);
  const u = await db.user.create({ data: { email: `staff-${tag}@example.com`, name: `Staff ${tag}`, role } });
  return { id: u.id, role, ip: null };
}
