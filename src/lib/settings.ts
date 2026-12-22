/**
 * Schema và giá trị mặc định của bảng Setting — AD-80.
 * Mỗi key lưu một JSON; đọc ra luôn parse qua schema tương ứng.
 */
import { z } from "zod";
import type { SettingKey } from "./constants";

const money = z.number().int().min(0);

export const shopSettingsSchema = z.object({
  name: z.string().min(1),
  hotline: z.string(),
  email: z.string(),
  address: z.string(),
  socials: z.object({
    facebook: z.string().optional(),
    youtube: z.string().optional(),
    tiktok: z.string().optional(),
    zalo: z.string().optional(),
  }),
});

export const shippingZoneSchema = z.object({
  code: z.string(),
  label: z.string(),
  /** Mã tỉnh/thành thuộc vùng. Rỗng = vùng mặc định cho các tỉnh còn lại */
  provinceCodes: z.array(z.string()),
  standardFee: money,
  /** Số ngày giao dự kiến (hiển thị) */
  standardDays: z.string(),
});

export const shippingSettingsSchema = z.object({
  zones: z.array(shippingZoneSchema).min(1),
  /** Phụ phí giao nhanh cộng thêm vào phí tiêu chuẩn */
  expressSurcharge: money,
  freeShipThreshold: money,
});

export const paymentSettingsSchema = z.object({
  cod: z.object({ enabled: z.boolean(), maxOrderAmount: money }),
  bankTransfer: z.object({
    enabled: z.boolean(),
    bankName: z.string(),
    bankBin: z.string(),
    accountNumber: z.string(),
    accountName: z.string(),
  }),
  vnpay: z.object({ enabled: z.boolean() }),
  momo: z.object({ enabled: z.boolean() }),
});

export const installmentSettingsSchema = z.object({
  /** Lãi suất tổng cho cả kỳ hạn (0.03 = 3%), theo số tháng */
  termRates: z.record(z.string(), z.number().min(0).max(1)),
});

export const inventorySettingsSchema = z.object({
  lowStockThreshold: z.number().int().min(0),
});

export const orderSettingsSchema = z.object({
  paymentTimeoutHours: z.number().int().min(1),
  returnWindowDays: z.number().int().min(0),
  maxQtyPerVariant: z.number().int().min(1),
});

export const settingSchemas = {
  shop: shopSettingsSchema,
  shipping: shippingSettingsSchema,
  payment: paymentSettingsSchema,
  installment: installmentSettingsSchema,
  inventory: inventorySettingsSchema,
  order: orderSettingsSchema,
} satisfies Record<SettingKey, z.ZodType>;

export type Settings = { [K in SettingKey]: z.infer<(typeof settingSchemas)[K]> };

export const DEFAULT_SETTINGS: Settings = {
  shop: {
    name: "ShopNow",
    hotline: "1900 1234",
    email: "hotro@shopnow.local",
    address: "12 Láng Hạ, Phường Giảng Võ, Hà Nội",
    socials: { facebook: "#", youtube: "#", tiktok: "#", zalo: "#" },
  },
  shipping: {
    zones: [
      { code: "HN_HCM", label: "Hà Nội, TP. Hồ Chí Minh", provinceCodes: ["01", "79"], standardFee: 20_000, standardDays: "1–2 ngày" },
      { code: "OTHER", label: "Tỉnh/thành khác", provinceCodes: [], standardFee: 35_000, standardDays: "2–4 ngày" },
    ],
    expressSurcharge: 30_000,
    freeShipThreshold: 500_000,
  },
  payment: {
    cod: { enabled: true, maxOrderAmount: 50_000_000 },
    bankTransfer: {
      enabled: true,
      bankName: "Vietcombank",
      bankBin: "970436",
      accountNumber: "0000000000",
      accountName: "CONG TY SHOPNOW (DU LIEU MAU)",
    },
    vnpay: { enabled: true },
    momo: { enabled: true },
  },
  installment: {
    termRates: { "3": 0, "6": 0, "9": 0.02, "12": 0.03 },
  },
  inventory: { lowStockThreshold: 5 },
  order: { paymentTimeoutHours: 24, returnWindowDays: 7, maxQtyPerVariant: 5 },
};
