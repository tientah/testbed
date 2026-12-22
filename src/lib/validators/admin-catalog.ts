import { z } from "zod";
import { SPEC_TYPES } from "@/lib/constants";

const slug = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập slug")
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang");
const optText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .regex(/^(\/[^\s]*|https:\/\/[^\s]+)$/, "Đường dẫn ảnh không hợp lệ")
  .nullable()
  .optional()
  .transform((v) => v || null);

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Tên quá ngắn").max(100),
  slug,
  parentId: z.string().nullable().optional().transform((v) => v || null),
  description: optText(1000),
  imageUrl,
  icon: optText(50),
  isActive: z.boolean().default(true),
  metaTitle: optText(200),
  metaDescription: optText(300),
});
export type CategoryInput = z.input<typeof categoryInputSchema>;

export const reorderSchema = z.object({ ids: z.array(z.string()).min(1).max(500) });

export const brandInputSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên").max(100),
  slug,
  logoUrl: imageUrl,
  description: optText(1000),
  isActive: z.boolean().default(true),
});
export type BrandInput = z.input<typeof brandInputSchema>;

export const specGroupInputSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên nhóm").max(100),
  sortOrder: z.number().int().default(0),
});

export const specInputSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z][a-z0-9_]{0,39}$/, "Mã thông số: chữ thường, số, dấu gạch dưới, bắt đầu bằng chữ"),
    label: z.string().trim().min(1, "Vui lòng nhập tên").max(100),
    type: SPEC_TYPES.schema,
    unit: optText(20),
    options: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
    filterable: z.boolean().default(false),
    comparable: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
  })
  .refine((v) => v.type !== "SELECT" || v.options.length > 0, { path: ["options"], message: "Kiểu chọn từ danh sách cần ít nhất 1 lựa chọn" });
export type SpecInput = z.input<typeof specInputSchema>;
