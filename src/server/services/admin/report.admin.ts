/** Báo cáo (AD-90) + xuất CSV; nhập/xuất bảng giá sản phẩm (AD-15) */
import "server-only";
import { AppError } from "@/lib/errors";
import { parseCsv } from "@/lib/csv";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

const DAY = 86_400_000;
const range = (fromKey: string, toKey: string) => ({ gte: new Date(`${fromKey}T00:00:00+07:00`), lt: new Date(new Date(`${toKey}T00:00:00+07:00`).getTime() + DAY) });

/** Doanh thu ghi nhận theo ngày giao thành công; lợi nhuận gộp ước tính theo giá vốn hiện tại */
export async function salesReport(fromKey: string, toKey: string) {
  const r = range(fromKey, toKey);
  const [orders, created, refunds, categories, brands] = await Promise.all([
    db.order.findMany({
      where: { status: { in: ["COMPLETED", "RETURNED"] }, deliveredAt: r },
      select: { total: true, shippingFee: true, paymentMethod: true, items: { select: { productId: true, quantity: true, returnedQuantity: true, lineTotal: true, discountAllocated: true, variant: { select: { costPrice: true } } } } },
    }),
    db.order.groupBy({ by: ["status"], where: { createdAt: r }, _count: { _all: true } }),
    db.refund.aggregate({ where: { createdAt: r }, _sum: { amount: true } }),
    db.category.findMany({ select: { id: true, name: true, parentId: true } }),
    db.brand.findMany({ select: { id: true, name: true } }),
  ]);
  const productIds = [...new Set(orders.flatMap((o) => o.items.map((i) => i.productId)))];
  const products = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, categoryId: true, brandId: true } });
  const pMap = new Map(products.map((p) => [p.id, p]));
  const catParent = new Map(categories.map((c) => [c.id, c.parentId]));
  const rootOf = (id: string) => {
    let cur = id;
    for (let i = 0; i < 5 && catParent.get(cur); i++) cur = catParent.get(cur)!;
    return cur;
  };
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const brandName = new Map(brands.map((b) => [b.id, b.name]));

  const byCategory = new Map<string, number>();
  const byBrand = new Map<string, number>();
  const byPayment = new Map<string, { orders: number; revenue: number }>();
  let revenue = 0;
  let cost = 0;
  for (const o of orders) {
    revenue += o.total;
    const pm = byPayment.get(o.paymentMethod) ?? { orders: 0, revenue: 0 };
    pm.orders++;
    pm.revenue += o.total;
    byPayment.set(o.paymentMethod, pm);
    for (const it of o.items) {
      const net = it.lineTotal - it.discountAllocated;
      const p = pMap.get(it.productId);
      if (p) {
        const root = catName.get(rootOf(p.categoryId)) ?? "Khác";
        byCategory.set(root, (byCategory.get(root) ?? 0) + net);
        const b = brandName.get(p.brandId) ?? "Khác";
        byBrand.set(b, (byBrand.get(b) ?? 0) + net);
      }
      cost += (it.variant?.costPrice ?? 0) * (it.quantity - it.returnedQuantity);
    }
  }
  const refunded = refunds._sum.amount ?? 0;
  const totalCreated = created.reduce((s, c) => s + c._count._all, 0);
  const cancelled = created.find((c) => c.status === "CANCELLED")?._count._all ?? 0;
  const sortDesc = (m: Map<string, number>) => [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  return {
    revenue,
    refunded,
    netRevenue: revenue - refunded,
    grossProfit: revenue - refunded - cost - orders.reduce((s, o) => s + o.shippingFee, 0),
    completedOrders: orders.length,
    avgOrderValue: orders.length ? Math.round(revenue / orders.length) : 0,
    createdOrders: totalCreated,
    cancelRate: totalCreated ? cancelled / totalCreated : 0,
    byCategory: sortDesc(byCategory),
    byBrand: sortDesc(byBrand),
    byPayment: [...byPayment].map(([method, v]) => ({ method, ...v })).sort((a, b) => b.revenue - a.revenue),
  };
}

export async function inventoryValue() {
  const rows = await db.productVariant.findMany({ where: { product: { deletedAt: null } }, select: { stock: true, costPrice: true } });
  return { units: rows.reduce((s, r) => s + r.stock, 0), value: rows.reduce((s, r) => s + r.stock * (r.costPrice ?? 0), 0) };
}

// ───────── Dữ liệu xuất CSV ─────────

export async function exportOrders(fromKey: string, toKey: string) {
  const orders = await db.order.findMany({ where: { createdAt: range(fromKey, toKey) }, orderBy: { createdAt: "asc" }, include: { _count: { select: { items: true } } } });
  return {
    headers: ["Mã đơn", "Ngày đặt", "Loại", "Trạng thái", "Thanh toán", "TT thanh toán", "Email", "SĐT", "Tạm tính", "Giảm combo", "Giảm voucher", "Mã voucher", "Phí ship", "Tổng", "Số dòng", "Ngày giao"],
    rows: orders.map((o) => [o.code, o.createdAt, o.type, o.status, o.paymentMethod, o.paymentStatus, o.email, o.shippingPhone, o.subtotal, o.comboDiscount, o.voucherDiscount, o.voucherCode, o.shippingFee, o.total, o._count.items, o.deliveredAt]),
  };
}

export async function exportInventory() {
  const rows = await db.productVariant.findMany({ where: { product: { deletedAt: null } }, orderBy: { sku: "asc" }, include: { product: { select: { name: true } } } });
  return {
    headers: ["SKU", "Sản phẩm", "Phiên bản", "Tồn kho", "Đang giữ", "Có thể bán", "Giá vốn", "Giá trị tồn", "Giá bán"],
    rows: rows.map((v) => [v.sku, v.product.name, v.name, v.stock, v.reserved, v.stock - v.reserved, v.costPrice, v.stock * (v.costPrice ?? 0), v.price]),
  };
}

export const PRICE_HEADERS = ["SKU", "Sản phẩm", "Phiên bản", "Giá bán", "Giá gốc (gạch ngang)", "Đang bán (1/0)"];

export async function exportPriceList() {
  const rows = await db.productVariant.findMany({ where: { product: { deletedAt: null } }, orderBy: { sku: "asc" }, include: { product: { select: { name: true } } } });
  return { headers: PRICE_HEADERS, rows: rows.map((v) => [v.sku, v.product.name, v.name, v.price, v.compareAtPrice ?? "", v.isActive ? 1 : 0]) };
}

/**
 * Nhập bảng giá: cập nhật Giá bán / Giá gốc / Đang bán theo SKU. Không tạo sản phẩm mới, không đổi tồn kho
 * (tồn kho chỉ đổi qua phiếu nhập/điều chỉnh). Lỗi một dòng → báo lại, các dòng khác vẫn chạy nếu dryRun=false.
 */
export async function importPriceList(csv: string, actor: Actor, dryRun: boolean) {
  const rows = parseCsv(csv);
  if (rows.length < 2) throw new AppError("VALIDATION_ERROR", "File không có dữ liệu");
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => head.indexOf(name.toLowerCase());
  const iSku = col("SKU"), iPrice = col("Giá bán"), iCompare = col("Giá gốc (gạch ngang)"), iActive = col("Đang bán (1/0)");
  if (iSku < 0 || iPrice < 0) throw new AppError("VALIDATION_ERROR", 'File cần có cột "SKU" và "Giá bán" (tải file mẫu bằng nút Xuất bảng giá)');
  if (rows.length > 5001) throw new AppError("VALIDATION_ERROR", "Tối đa 5000 dòng mỗi lần");

  const money = (s: string | undefined) => {
    const t = (s ?? "").replace(/[.\s₫đ]/g, "").replace(/,/g, "");
    return t === "" ? null : /^\d+$/.test(t) ? Number(t) : NaN;
  };
  const errors: { line: number; message: string }[] = [];
  const changes: { id: string; sku: string; before: { price: number; compareAtPrice: number | null; isActive: boolean }; after: { price: number; compareAtPrice: number | null; isActive: boolean } }[] = [];
  const skus = rows.slice(1).map((r) => (r[iSku] ?? "").trim());
  const variants = await db.productVariant.findMany({ where: { sku: { in: skus } }, select: { id: true, sku: true, price: true, compareAtPrice: true, isActive: true, productId: true } });
  const bySku = new Map(variants.map((v) => [v.sku, v]));

  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const v = bySku.get(skus[idx]);
    if (!v) return errors.push({ line, message: `Không tìm thấy SKU "${skus[idx]}"` });
    const price = money(r[iPrice]);
    if (price === null || Number.isNaN(price) || price <= 0) return errors.push({ line, message: "Giá bán không hợp lệ" });
    const compare = iCompare >= 0 ? money(r[iCompare]) : v.compareAtPrice;
    if (Number.isNaN(compare)) return errors.push({ line, message: "Giá gốc không hợp lệ" });
    if (compare !== null && compare <= price) return errors.push({ line, message: "Giá gốc phải lớn hơn giá bán (hoặc để trống)" });
    const activeRaw = iActive >= 0 ? (r[iActive] ?? "").trim() : "";
    const isActive = activeRaw === "" ? v.isActive : activeRaw === "1";
    if (price !== v.price || compare !== v.compareAtPrice || isActive !== v.isActive) {
      changes.push({ id: v.id, sku: v.sku, before: { price: v.price, compareAtPrice: v.compareAtPrice, isActive: v.isActive }, after: { price, compareAtPrice: compare, isActive } });
    }
  });

  if (!dryRun && changes.length && !errors.length) {
    await db.$transaction(async (tx) => {
      for (const c of changes) await tx.productVariant.update({ where: { id: c.id }, data: c.after });
      // Cập nhật khoảng giá hiển thị của sản phẩm
      const productIds = [...new Set(variants.filter((v) => changes.some((c) => c.id === v.id)).map((v) => v.productId))];
      for (const pid of productIds) {
        const agg = await tx.productVariant.aggregate({ where: { productId: pid, isActive: true }, _min: { price: true }, _max: { price: true } });
        await tx.product.update({ where: { id: pid }, data: { minPrice: agg._min.price ?? 0, maxPrice: agg._max.price ?? 0 } });
      }
      await audit(tx, actor, "product.import_prices", "ProductVariant", "bulk", { after: { count: changes.length, changes: changes.slice(0, 200) } });
    });
  }
  return { total: rows.length - 1, changes: changes.length, errors, applied: !dryRun && !errors.length && changes.length > 0, preview: changes.slice(0, 50) };
}
