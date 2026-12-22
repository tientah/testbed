import { z } from "zod";
import { PRODUCT_STATUS, PRODUCT_TAGS } from "@/lib/constants";

const optText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
const imageUrl = z.string().trim().max(500).regex(/^(\/[^\s]*|https:\/\/[^\s]+)$/, "Đường dẫn ảnh không hợp lệ");
const money = z.number({ error: "Vui lòng nhập số" }).int("Phải là số nguyên").min(0);

export const productVariantInputSchema = z
  .object({
    id: z.string().optional(),
    /** Giá trị theo thứ tự các trục biến thể */
    optionValues: z.array(z.string().trim().min(1)).max(3),
    sku: z.string().trim().min(2, "Nhập SKU").max(60).regex(/^[A-Za-z0-9._-]+$/, "SKU chỉ gồm chữ, số, . _ -"),
    price: money.min(1000, "Giá bán phải > 0"),
    compareAtPrice: money.nullable().optional(),
    costPrice: money.nullable().optional(),
    /** Chỉ dùng khi tạo biến thể mới (sản phẩm không quản lý serial) */
    initialStock: z.number().int().min(0).max(100_000).default(0),
    lowStockThreshold: z.number().int().min(0).nullable().optional(),
    imageUrl: imageUrl.nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .refine((v) => !v.compareAtPrice || v.compareAtPrice >= v.price, { path: ["compareAtPrice"], message: "Giá gốc phải ≥ giá bán" });

export const productInputSchema = z
  .object({
    name: z.string().trim().min(3, "Tên quá ngắn").max(200),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang"),
    categoryId: z.string().min(1, "Chọn danh mục"),
    brandId: z.string().min(1, "Chọn thương hiệu"),
    shortDescription: optText(500),
    description: optText(50_000),
    keywords: optText(500),
    tags: z.array(PRODUCT_TAGS.schema).default([]),
    status: PRODUCT_STATUS.schema,
    warrantyMonths: z.number().int().min(0).max(120),
    trackSerial: z.boolean(),
    isFeatured: z.boolean().default(false),
    preorder: z.boolean().default(false),
    preorderEta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    preorderDepositType: z.enum(["PERCENT", "FIXED"]).nullable().optional(),
    preorderDepositValue: z.number().int().min(0).nullable().optional(),
    metaTitle: optText(200),
    metaDescription: optText(300),
    images: z.array(z.object({ url: imageUrl, alt: optText(200) })).max(20),
    options: z
      .array(
        z.object({
          name: z.string().trim().min(1, "Nhập tên trục").max(50),
          values: z.array(z.object({ value: z.string().trim().min(1).max(50), colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional() })).min(1, "Trục cần ít nhất 1 giá trị").max(30),
        }),
      )
      .max(3, "Tối đa 3 trục biến thể"),
    variants: z.array(productVariantInputSchema).min(1, "Sản phẩm cần ít nhất 1 biến thể").max(200),
    /** specId → giá trị (chuỗi, số, true/false); null/"" = bỏ trống */
    specs: z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).default({}),
  })
  .superRefine((v, ctx) => {
    const combos = new Set<string>();
    v.variants.forEach((variant, i) => {
      if (variant.optionValues.length !== v.options.length) {
        ctx.addIssue({ code: "custom", path: ["variants", i], message: "Biến thể không khớp các trục" });
        return;
      }
      variant.optionValues.forEach((val, oi) => {
        if (!v.options[oi].values.some((x) => x.value === val)) ctx.addIssue({ code: "custom", path: ["variants", i], message: `Giá trị "${val}" không có trong trục ${v.options[oi].name}` });
      });
      const key = variant.optionValues.join("|");
      if (combos.has(key)) ctx.addIssue({ code: "custom", path: ["variants", i], message: "Biến thể bị trùng tổ hợp" });
      combos.add(key);
    });
    const skus = v.variants.map((x) => x.sku.toUpperCase());
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "SKU bị trùng trong sản phẩm" });
    if (v.status === "ACTIVE" && !v.variants.some((x) => x.isActive)) ctx.addIssue({ code: "custom", path: ["status"], message: "Sản phẩm đang bán cần ít nhất 1 biến thể đang bật" });
    if (v.preorder && !v.preorderEta) ctx.addIssue({ code: "custom", path: ["preorderEta"], message: "Nhập ngày dự kiến có hàng" });
  });
export type ProductInput = z.input<typeof productInputSchema>;
export type ProductInputParsed = z.output<typeof productInputSchema>;

export const productBulkSchema = z.object({
  ids: z.array(z.string()).min(1).max(200),
  action: z.enum(["show", "hide", "delete", "addTag", "removeTag", "feature", "unfeature"]),
  tag: PRODUCT_TAGS.schema.optional(),
});

/** Sinh tổ hợp biến thể (tích Đề-các) */
export function cartesian(values: string[][]): string[][] {
  return values.reduce<string[][]>((acc, list) => acc.flatMap((prefix) => list.map((v) => [...prefix, v])), [[]]);
}
