/**
 * Dữ liệu bổ sung để tính tiền một nhóm biến thể: danh mục (cho phạm vi voucher),
 * giá flash sale, giảm combo. Giỏ hàng và tạo đơn dùng chung để kết quả luôn khớp.
 */
import "server-only";
import { db, type TxClient } from "@/server/db";

type Client = typeof db | TxClient;

/** id danh mục → [chính nó, cha, ông…] */
export async function categoryAncestors(client: Client = db): Promise<Map<string, string[]>> {
  const cats = await client.category.findMany({ select: { id: true, parentId: true } });
  const parent = new Map(cats.map((c) => [c.id, c.parentId]));
  const out = new Map<string, string[]>();
  for (const c of cats) {
    const chain: string[] = [];
    let cur: string | null | undefined = c.id;
    while (cur && chain.length < 5) {
      chain.push(cur);
      cur = parent.get(cur);
    }
    out.set(c.id, chain);
  }
  return out;
}

export type ContextLine = { variantId: string; productId: string; basePrice: number; quantity: number };
export type LineAdjustment = {
  unitPrice: number;
  isSale: boolean;
  flashSaleItemId: string | null;
  /** Tổng giảm combo của dòng (đã nhân số lượng); 0 nếu dòng đang flash sale */
  comboDiscount: number;
};

const activeWindow = (now: Date) => ({ isActive: true, startsAt: { lte: now }, endsAt: { gte: now } });

/** Suất flash sale đang chạy, còn suất, cho các biến thể — giá thấp nhất thắng */
export async function activeFlashItems(variantIds: string[], client: Client = db, now = new Date()) {
  if (!variantIds.length) return new Map<string, { id: string; salePrice: number; remaining: number; endsAt: Date; flashSaleName: string }>();
  const rows = await client.flashSaleItem.findMany({
    where: { variantId: { in: variantIds }, flashSale: activeWindow(now) },
    include: { flashSale: { select: { endsAt: true, name: true } } },
  });
  const out = new Map<string, { id: string; salePrice: number; remaining: number; endsAt: Date; flashSaleName: string }>();
  for (const r of rows) {
    const remaining = r.quota - r.soldCount;
    if (remaining <= 0) continue;
    const cur = out.get(r.variantId);
    if (!cur || r.salePrice < cur.salePrice) out.set(r.variantId, { id: r.id, salePrice: r.salePrice, remaining, endsAt: r.flashSale.endsAt, flashSaleName: r.flashSale.name });
  }
  return out;
}

/**
 * Đơn giá thực tế + giảm combo cho từng dòng (docs/03 mục 4):
 * - Flash sale áp khi còn đủ suất cho cả số lượng của dòng.
 * - Combo: sản phẩm phụ được giảm khi trong đơn có sản phẩm chính; số lượng được giảm ≤ số lượng sản phẩm chính.
 *   Dòng đang flash sale không hưởng combo. Một sản phẩm thuộc nhiều combo → lấy mức giảm cao nhất.
 */
export async function pricingAdjustments(lines: ContextLine[], client: Client = db, now = new Date()): Promise<Map<string, LineAdjustment>> {
  const flash = await activeFlashItems(lines.map((l) => l.variantId), client, now);
  const productIds = [...new Set(lines.map((l) => l.productId))];
  const combos = productIds.length
    ? await client.combo.findMany({
        where: {
          mainProductId: { in: productIds },
          isActive: true,
          AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
        },
        include: { items: true },
      })
    : [];
  const qtyByProduct = new Map<string, number>();
  for (const l of lines) qtyByProduct.set(l.productId, (qtyByProduct.get(l.productId) ?? 0) + l.quantity);

  // productId phụ → { giảm/chiếc, số lượng tối đa được giảm }
  const comboFor = new Map<string, { perUnit: number; cap: number }>();
  for (const c of combos) {
    const mainQty = qtyByProduct.get(c.mainProductId) ?? 0;
    for (const it of c.items) {
      if (it.productId === c.mainProductId) continue;
      const cur = comboFor.get(it.productId);
      if (!cur || it.discountAmount > cur.perUnit) comboFor.set(it.productId, { perUnit: it.discountAmount, cap: mainQty });
    }
  }

  const out = new Map<string, LineAdjustment>();
  for (const l of lines) {
    const f = flash.get(l.variantId);
    if (f && f.remaining >= l.quantity) {
      out.set(l.variantId, { unitPrice: f.salePrice, isSale: true, flashSaleItemId: f.id, comboDiscount: 0 });
      continue;
    }
    const c = comboFor.get(l.productId);
    let combo = 0;
    if (c && c.cap > 0) {
      const qty = Math.min(l.quantity, c.cap);
      c.cap -= qty;
      combo = Math.min(c.perUnit, l.basePrice) * qty;
    }
    out.set(l.variantId, { unitPrice: l.basePrice, isSale: false, flashSaleItemId: null, comboDiscount: combo });
  }
  return out;
}
