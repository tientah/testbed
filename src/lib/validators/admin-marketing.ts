import { z } from "zod";
import { BANNER_POSITION, VOUCHER_SCOPE, VOUCHER_TYPE } from "@/lib/constants";

const dateTime = z.coerce.date({ message: "Ngày giờ không hợp lệ" });
const money = z.number().int().min(0);

export const voucherInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,30}$/, "Mã 3–30 ký tự: chữ in hoa, số, - hoặc _"),
    description: z.string().trim().max(300).nullable().optional(),
    type: VOUCHER_TYPE.schema,
    value: money,
    maxDiscount: money.nullable().optional(),
    minOrderValue: money.default(0),
    scope: VOUCHER_SCOPE.schema.default("ALL"),
    scopeIds: z.array(z.string()).max(200).default([]),
    applyToSaleItems: z.boolean().default(false),
    usageLimit: z.number().int().min(1).nullable().optional(),
    perUserLimit: z.number().int().min(1).max(100).default(1),
    startsAt: dateTime,
    endsAt: dateTime,
    isActive: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt <= v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Thời gian kết thúc phải sau thời gian bắt đầu" });
    if (v.type === "PERCENT" && (v.value < 1 || v.value > 100)) ctx.addIssue({ code: "custom", path: ["value"], message: "Phần trăm từ 1 đến 100" });
    if (v.type === "FIXED" && v.value < 1000) ctx.addIssue({ code: "custom", path: ["value"], message: "Số tiền giảm tối thiểu 1.000đ" });
    if (v.scope !== "ALL" && v.scopeIds.length === 0) ctx.addIssue({ code: "custom", path: ["scopeIds"], message: "Chọn ít nhất một danh mục / sản phẩm áp dụng" });
  });
export type VoucherInput = z.output<typeof voucherInputSchema>;

export const bannerInputSchema = z
  .object({
    position: BANNER_POSITION.schema,
    title: z.string().trim().min(1, "Nhập tiêu đề").max(150),
    imageUrl: z.string().min(1, "Chọn ảnh banner"),
    mobileImageUrl: z.string().nullable().optional(),
    link: z
      .string()
      .trim()
      .max(500)
      .refine((s) => s === "" || s.startsWith("/") || /^https:\/\//.test(s), "Liên kết phải bắt đầu bằng / hoặc https://")
      .nullable()
      .optional(),
    categoryId: z.string().nullable().optional(),
    startsAt: dateTime.nullable().optional(),
    endsAt: dateTime.nullable().optional(),
    sortOrder: z.number().int().default(0),
    isActive: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.position === "CATEGORY" && !v.categoryId) ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Chọn danh mục hiển thị banner" });
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Thời gian kết thúc phải sau thời gian bắt đầu" });
  });
export type BannerInput = z.output<typeof bannerInputSchema>;
