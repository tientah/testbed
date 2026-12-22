import { z } from "zod";

const money = z.number().int().min(0).max(2_000_000_000);
const date = z.coerce.date();

export const flashSaleInputSchema = z
  .object({
    name: z.string().trim().min(2, "Nhập tên chương trình").max(120),
    startsAt: date,
    endsAt: date,
    isActive: z.boolean().default(true),
    items: z
      .array(z.object({ variantId: z.string().min(1), salePrice: money.min(1, "Nhập giá sale"), quota: z.number().int().min(1, "Số suất ≥ 1").max(100_000) }))
      .min(1, "Thêm ít nhất một sản phẩm"),
  })
  .refine((v) => v.endsAt > v.startsAt, { path: ["endsAt"], message: "Thời gian kết thúc phải sau thời gian bắt đầu" })
  .refine((v) => new Set(v.items.map((i) => i.variantId)).size === v.items.length, { path: ["items"], message: "Mỗi biến thể chỉ thêm một lần" });
export type FlashSaleInput = z.output<typeof flashSaleInputSchema>;

export const comboInputSchema = z
  .object({
    name: z.string().trim().min(2, "Nhập tên combo").max(120),
    mainProductId: z.string().min(1, "Chọn sản phẩm chính"),
    startsAt: date.nullable().default(null),
    endsAt: date.nullable().default(null),
    isActive: z.boolean().default(true),
    items: z.array(z.object({ productId: z.string().min(1), discountAmount: money.min(1, "Nhập mức giảm") })).min(1, "Thêm ít nhất một sản phẩm mua kèm"),
  })
  .refine((v) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "Thời gian kết thúc phải sau thời gian bắt đầu" })
  .refine((v) => !v.items.some((i) => i.productId === v.mainProductId), { path: ["items"], message: "Sản phẩm mua kèm phải khác sản phẩm chính" });
export type ComboInput = z.output<typeof comboInputSchema>;
