import { describe, expect, it } from "vitest";
import { allocateDiscount, priceOrder, quoteShipping } from "@/lib/pricing";
import { DEFAULT_SETTINGS } from "@/lib/settings";

const shippingSettings = DEFAULT_SETTINGS.shipping; // HN/HCM 20k, tỉnh khác 35k, nhanh +30k, miễn phí từ 500k

describe("quoteShipping", () => {
  it("chọn vùng theo mã tỉnh, tỉnh không có trong vùng nào → vùng mặc định", () => {
    expect(quoteShipping(shippingSettings, "01", "STANDARD", 100_000)).toMatchObject({ zoneCode: "HN_HCM", fee: 20_000 });
    expect(quoteShipping(shippingSettings, "79", "STANDARD", 100_000)).toMatchObject({ zoneCode: "HN_HCM", fee: 20_000 });
    expect(quoteShipping(shippingSettings, "48", "STANDARD", 100_000)).toMatchObject({ zoneCode: "OTHER", fee: 35_000 });
  });

  it("giao nhanh cộng phụ phí", () => {
    expect(quoteShipping(shippingSettings, "48", "EXPRESS", 100_000).fee).toBe(65_000);
  });

  it("đạt ngưỡng: miễn phí phần tiêu chuẩn, vẫn tính phụ phí giao nhanh", () => {
    expect(quoteShipping(shippingSettings, "48", "STANDARD", 500_000)).toMatchObject({ fee: 0, freeShipApplied: true });
    expect(quoteShipping(shippingSettings, "48", "EXPRESS", 500_000)).toMatchObject({ fee: 30_000, freeShipApplied: true });
    expect(quoteShipping(shippingSettings, "48", "STANDARD", 499_999)).toMatchObject({ fee: 35_000, freeShipApplied: false });
  });
});

describe("allocateDiscount", () => {
  it("tổng phân bổ luôn bằng khoản giảm", () => {
    const r = allocateDiscount([19_990_000, 390_000, 1_000], 500_000);
    expect(r.reduce((a, b) => a + b, 0)).toBe(500_000);
    expect(r[0]).toBeGreaterThan(r[1]);
  });
  it("dòng cuối nhận phần dư", () => {
    expect(allocateDiscount([10, 10, 10], 10)).toEqual([3, 3, 4]);
  });
  it("bỏ qua dòng 0đ ở cuối khi nhận phần dư", () => {
    expect(allocateDiscount([10, 10, 0], 3)).toEqual([1, 2, 0]);
  });
  it("không giảm quá tổng tiền", () => {
    expect(allocateDiscount([100, 100], 1000)).toEqual([100, 100]);
  });
  it("giảm 0 hoặc không có dòng", () => {
    expect(allocateDiscount([100], 0)).toEqual([0]);
    expect(allocateDiscount([], 50)).toEqual([]);
  });
});

describe("priceOrder", () => {
  const lines = [
    { key: "iphone", unitPrice: 19_990_000, quantity: 1 },
    { key: "op-lung", unitPrice: 390_000, quantity: 2 },
  ];

  it("tính tạm tính và tổng khi chưa biết địa chỉ (chưa có phí ship)", () => {
    const r = priceOrder({ lines });
    expect(r.subtotal).toBe(20_770_000);
    expect(r.lines.map((l) => l.lineTotal)).toEqual([19_990_000, 780_000]);
    expect(r.shipping).toBeNull();
    expect(r.total).toBe(20_770_000);
  });

  it("đơn nhỏ ở tỉnh khác: cộng phí ship và báo còn thiếu bao nhiêu để miễn phí", () => {
    const r = priceOrder({
      lines: [{ key: "cap", unitPrice: 290_000, quantity: 1 }],
      shipping: { settings: shippingSettings, provinceCode: "48", method: "STANDARD" },
    });
    expect(r.shippingFee).toBe(35_000);
    expect(r.total).toBe(325_000);
    expect(r.freeShipRemaining).toBe(210_000);
  });

  it("đơn lớn được miễn phí ship", () => {
    const r = priceOrder({ lines, shipping: { settings: shippingSettings, provinceCode: "01", method: "STANDARD" } });
    expect(r.shippingFee).toBe(0);
    expect(r.total).toBe(20_770_000);
    expect(r.freeShipRemaining).toBe(0);
  });

  it("từ chối số tiền/số lượng không hợp lệ", () => {
    expect(() => priceOrder({ lines: [{ key: "x", unitPrice: 10.5, quantity: 1 }] })).toThrow();
    expect(() => priceOrder({ lines: [{ key: "x", unitPrice: 10, quantity: -1 }] })).toThrow();
  });
});

describe("voucher và combo (docs/03 mục 4)", () => {
  const base = { scope: "ALL" as const, scopeIds: [], applyToSaleItems: false, minOrderValue: 0, maxDiscount: null };
  const ship = { settings: shippingSettings, provinceCode: "01", method: "STANDARD" as const };

  it("ví dụ trong tài liệu: combo 100k + TECH5 5% tối đa 500k → 19.780.000", () => {
    const r = priceOrder({
      lines: [
        { key: "ip", unitPrice: 19_990_000, quantity: 1 },
        { key: "op", unitPrice: 390_000, quantity: 1, comboDiscount: 100_000 },
      ],
      shipping: ship,
      voucher: { ...base, code: "TECH5", type: "PERCENT", value: 5, maxDiscount: 500_000 },
    });
    expect(r).toMatchObject({ subtotal: 20_380_000, comboDiscount: 100_000, voucherDiscount: 500_000, shippingFee: 0, total: 19_780_000, voucherError: null });
    expect(r.lines.reduce((s, l) => s + l.discountAllocated, 0)).toBe(600_000);
  });

  it("FIXED không vượt quá cơ sở; đơn tối thiểu so với tạm tính", () => {
    const v = { ...base, code: "GIAM1TR", type: "FIXED" as const, value: 1_000_000, minOrderValue: 500_000 };
    expect(priceOrder({ lines: [{ key: "a", unitPrice: 600_000, quantity: 1 }], voucher: v })).toMatchObject({ voucherDiscount: 600_000, total: 0 });
    const r = priceOrder({ lines: [{ key: "a", unitPrice: 400_000, quantity: 1 }], voucher: v });
    expect(r.voucherDiscount).toBe(0);
    expect(r.voucherError).toMatch(/đơn từ/);
    expect(r.total).toBe(400_000);
  });

  it("phạm vi danh mục / sản phẩm và hàng flash sale", () => {
    const lines = [
      { key: "a", unitPrice: 1_000_000, quantity: 1, productId: "p1", categoryIds: ["phone", "root"] },
      { key: "b", unitPrice: 1_000_000, quantity: 1, productId: "p2", categoryIds: ["acc"], isSale: true },
    ];
    expect(priceOrder({ lines, voucher: { ...base, code: "C", type: "PERCENT", value: 10, scope: "CATEGORY", scopeIds: ["root"] } }).voucherDiscount).toBe(100_000);
    expect(priceOrder({ lines, voucher: { ...base, code: "P", type: "PERCENT", value: 10, scope: "PRODUCT", scopeIds: ["p2"] } }).voucherError).toBeTruthy();
    expect(priceOrder({ lines, voucher: { ...base, code: "S", type: "PERCENT", value: 10, applyToSaleItems: true } }).voucherDiscount).toBe(200_000);
    expect(priceOrder({ lines, voucher: { ...base, code: "N", type: "PERCENT", value: 10 } }).voucherDiscount).toBe(100_000);
  });

  it("FREESHIP giảm phí ship, phụ phí nhanh vẫn được giảm trong giới hạn", () => {
    const v = { ...base, code: "FS", type: "FREESHIP" as const, value: 30_000 };
    const r = priceOrder({ lines: [{ key: "a", unitPrice: 100_000, quantity: 1 }], shipping: { ...ship, provinceCode: "48" }, voucher: v });
    expect(r).toMatchObject({ shippingFee: 35_000, voucherDiscount: 30_000, total: 105_000 });
    const free = priceOrder({ lines: [{ key: "a", unitPrice: 900_000, quantity: 1 }], shipping: ship, voucher: v });
    expect(free.voucherError).toMatch(/đã được miễn phí/);
  });

  it("voucher làm tạm tính sau giảm xuống dưới ngưỡng → mất miễn phí ship", () => {
    const r = priceOrder({ lines: [{ key: "a", unitPrice: 520_000, quantity: 1 }], shipping: ship, voucher: { ...base, code: "X", type: "FIXED", value: 50_000 } });
    expect(r).toMatchObject({ shippingFee: 20_000, total: 490_000 });
  });

  it("dòng flash sale không hưởng combo", () => {
    expect(priceOrder({ lines: [{ key: "a", unitPrice: 100_000, quantity: 1, isSale: true, comboDiscount: 10_000 }] }).comboDiscount).toBe(0);
  });
});
