/**
 * Tính tiền đơn hàng — docs/03-luong-nghiep-vu.md mục 4.
 * Module THUẦN (không gọi DB) để giỏ hàng, checkout và admin dùng chung, và dễ unit test.
 * Mọi số tiền là số nguyên VND; chia/phần trăm làm tròn xuống.
 *
 * Flash sale: nơi gọi truyền sẵn đơn giá flash sale + cờ `isSale`. Combo: nơi gọi truyền mức giảm combo của dòng.
 */
import type { ShippingMethod } from "./constants";
import type { Settings } from "./settings";

export type ShippingSettings = Settings["shipping"];

export type PricingLineInput = {
  /** Khóa nhận diện dòng (vd variantId) */
  key: string;
  unitPrice: number;
  quantity: number;
  /** Dùng để xét phạm vi voucher */
  productId?: string;
  /** Danh mục của sản phẩm và mọi danh mục cha */
  categoryIds?: string[];
  /** Dòng đang hưởng giá flash sale */
  isSale?: boolean;
  /** Tổng giảm combo cho dòng này (đã nhân số lượng) */
  comboDiscount?: number;
};

export type VoucherRule = {
  code: string;
  type: "PERCENT" | "FIXED" | "FREESHIP";
  /** PERCENT: số %, FIXED: số tiền, FREESHIP: mức giảm phí ship tối đa (0 = miễn toàn bộ) */
  value: number;
  maxDiscount: number | null;
  minOrderValue: number;
  scope: "ALL" | "CATEGORY" | "PRODUCT";
  scopeIds: string[];
  applyToSaleItems: boolean;
};

export type AppliedVoucher = { code: string; type: VoucherRule["type"]; discount: number };

export type PricedLine = PricingLineInput & {
  lineTotal: number;
  /** Phần giảm giá phân bổ cho dòng này — dùng khi hoàn tiền từng phần */
  discountAllocated: number;
};

export type ShippingQuote = {
  zoneCode: string;
  zoneLabel: string;
  estimatedDays: string;
  /** Phí trước khi áp ngưỡng miễn phí */
  baseFee: number;
  fee: number;
  freeShipApplied: boolean;
};

export type PricingResult = {
  lines: PricedLine[];
  subtotal: number;
  comboDiscount: number;
  /** Gồm cả phần giảm phí ship của voucher FREESHIP */
  voucherDiscount: number;
  discountTotal: number;
  voucher: AppliedVoucher | null;
  /** Lý do voucher không áp dụng được (khi có truyền voucher) */
  voucherError: string | null;
  /** null khi chưa biết tỉnh/thành nhận hàng */
  shipping: ShippingQuote | null;
  shippingFee: number;
  total: number;
  /** Còn thiếu bao nhiêu để được miễn phí vận chuyển (0 nếu đã đạt) */
  freeShipRemaining: number;
};

function assertInt(n: number, name: string) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`${name} phải là số nguyên không âm (nhận ${n})`);
}

/**
 * Phí vận chuyển theo vùng.
 * - Vùng: vùng có chứa mã tỉnh; không có thì dùng vùng mặc định (provinceCodes rỗng).
 * - Giao nhanh: cộng phụ phí.
 * - Đạt ngưỡng miễn phí: miễn phí phần tiêu chuẩn; phụ phí giao nhanh vẫn tính.
 */
export function quoteShipping(
  settings: ShippingSettings,
  provinceCode: string,
  method: ShippingMethod,
  amountAfterDiscount: number,
): ShippingQuote {
  const zone =
    settings.zones.find((z) => z.provinceCodes.includes(provinceCode)) ??
    settings.zones.find((z) => z.provinceCodes.length === 0) ??
    settings.zones[0];

  const surcharge = method === "EXPRESS" ? settings.expressSurcharge : 0;
  const freeShipApplied = amountAfterDiscount >= settings.freeShipThreshold;
  const baseFee = zone.standardFee + surcharge;

  return {
    zoneCode: zone.code,
    zoneLabel: zone.label,
    estimatedDays: method === "EXPRESS" ? "Trong 24 giờ" : zone.standardDays,
    baseFee,
    fee: freeShipApplied ? surcharge : baseFee,
    freeShipApplied,
  };
}

/**
 * Phân bổ một khoản giảm giá cho các dòng theo tỉ lệ thành tiền.
 * Làm tròn xuống, dòng cuối (có thành tiền > 0) nhận phần dư → tổng phân bổ luôn đúng bằng `discount`.
 */
export function allocateDiscount(lineTotals: number[], discount: number): number[] {
  const sum = lineTotals.reduce((a, b) => a + b, 0);
  if (discount <= 0 || sum <= 0) return lineTotals.map(() => 0);
  const capped = Math.min(discount, sum);

  const result = lineTotals.map((t) => Math.floor((capped * t) / sum));
  const remainder = capped - result.reduce((a, b) => a + b, 0);
  const lastIdx = lineTotals.findLastIndex((t) => t > 0);
  result[lastIdx] += remainder;
  return result;
}

export type PriceOrderInput = {
  lines: PricingLineInput[];
  shipping?: {
    settings: ShippingSettings;
    provinceCode: string | null | undefined;
    method: ShippingMethod;
  };
  voucher?: VoucherRule | null;
};

function voucherEligible(rule: VoucherRule, line: PricingLineInput): boolean {
  if (line.isSale && !rule.applyToSaleItems) return false;
  if (rule.scope === "PRODUCT") return !!line.productId && rule.scopeIds.includes(line.productId);
  if (rule.scope === "CATEGORY") return (line.categoryIds ?? []).some((c) => rule.scopeIds.includes(c));
  return true;
}

export function priceOrder({ lines, shipping, voucher }: PriceOrderInput): PricingResult {
  for (const l of lines) {
    assertInt(l.unitPrice, "Đơn giá");
    assertInt(l.quantity, "Số lượng");
    assertInt(l.comboDiscount ?? 0, "Giảm combo");
  }

  const lineTotals = lines.map((l) => l.unitPrice * l.quantity);
  const subtotal = lineTotals.reduce((a, b) => a + b, 0);

  // 4. Combo — giảm cho dòng không quá thành tiền dòng; dòng flash sale không hưởng combo
  const combos = lines.map((l, i) => (l.isSale ? 0 : Math.min(l.comboDiscount ?? 0, lineTotals[i])));
  const comboDiscount = combos.reduce((a, b) => a + b, 0);

  // 5. Voucher trên sản phẩm
  let voucherError: string | null = null;
  let productVoucher = 0;
  let eligible: boolean[] = lines.map(() => false);
  if (voucher) {
    eligible = lines.map((l) => voucherEligible(voucher, l));
    const base = lines.reduce((s, _, i) => s + (eligible[i] ? lineTotals[i] - combos[i] : 0), 0);
    if (!lines.length) voucherError = "Chưa có sản phẩm nào được chọn";
    else if (subtotal < voucher.minOrderValue) voucherError = `Mã chỉ áp dụng cho đơn từ ${voucher.minOrderValue.toLocaleString("vi-VN")}đ`;
    else if (voucher.type !== "FREESHIP" && base <= 0) voucherError = "Mã không áp dụng cho sản phẩm trong giỏ";
    else if (voucher.type === "PERCENT") productVoucher = Math.min(Math.floor((base * voucher.value) / 100), voucher.maxDiscount ?? Infinity);
    else if (voucher.type === "FIXED") productVoucher = Math.min(voucher.value, base);
  }

  // Phân bổ: combo theo dòng; voucher theo tỉ lệ trên các dòng thuộc phạm vi
  const voucherAlloc = allocateDiscount(
    lines.map((_, i) => (eligible[i] ? lineTotals[i] - combos[i] : 0)),
    productVoucher,
  );
  const amountAfterDiscount = subtotal - comboDiscount - productVoucher;

  // 6. Vận chuyển
  const quote =
    shipping && shipping.provinceCode
      ? quoteShipping(shipping.settings, shipping.provinceCode, shipping.method, amountAfterDiscount)
      : null;
  const shippingFee = quote?.fee ?? 0;
  let shipVoucher = 0;
  if (voucher?.type === "FREESHIP" && !voucherError) {
    if (!quote) voucherError = "Chọn địa chỉ nhận hàng để áp mã miễn phí vận chuyển";
    else if (shippingFee === 0) voucherError = "Đơn hàng đã được miễn phí vận chuyển";
    else shipVoucher = voucher.value > 0 ? Math.min(voucher.value, shippingFee) : shippingFee;
  }

  const voucherDiscount = voucherError ? 0 : productVoucher + shipVoucher;
  const finalProductVoucher = voucherError ? 0 : productVoucher;
  const threshold = shipping?.settings.freeShipThreshold ?? 0;

  return {
    lines: lines.map((l, i) => ({
      ...l,
      lineTotal: lineTotals[i],
      discountAllocated: combos[i] + (voucherError ? 0 : voucherAlloc[i]),
    })),
    subtotal,
    comboDiscount,
    voucherDiscount,
    discountTotal: comboDiscount + voucherDiscount,
    voucher: voucher && !voucherError ? { code: voucher.code, type: voucher.type, discount: voucherDiscount } : null,
    voucherError,
    shipping: quote,
    shippingFee,
    total: Math.max(0, subtotal - comboDiscount - finalProductVoucher + shippingFee - (voucherError ? 0 : shipVoucher)),
    freeShipRemaining: Math.max(0, threshold - (subtotal - comboDiscount - finalProductVoucher)),
  };
}

/** Tiền cọc đơn đặt trước — PERCENT: % trên tổng đơn; FIXED: số tiền mỗi chiếc. Không vượt tổng đơn. */
export function preorderDeposit(total: number, quantity: number, type: string | null, value: number | null): number {
  if (!type || !value) return total;
  const d = type === "PERCENT" ? Math.floor((total * Math.min(value, 100)) / 100) : value * quantity;
  return Math.min(total, Math.max(0, d));
}

/** Ước tính trả góp mỗi tháng — docs/03 mục 9: ceil((giá − trả trước) × (1 + lãi kỳ hạn) / số tháng) */
export function installmentMonthly(price: number, downPayment: number, months: number, rate: number): number {
  const loan = Math.max(0, price - downPayment);
  return Math.ceil((loan * (1 + rate)) / months);
}
