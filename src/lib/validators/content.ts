import { z } from "zod";
import { emailSchema } from "./auth";

export const pageInputSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường không dấu, số và gạch ngang").max(80),
  title: z.string().trim().min(2, "Nhập tiêu đề").max(150),
  content: z.string().max(200_000),
  metaTitle: z.string().trim().max(150).nullable().optional(),
  metaDescription: z.string().trim().max(300).nullable().optional(),
  isPublished: z.boolean().default(true),
});
export type PageInput = z.output<typeof pageInputSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Nhập họ tên").max(100),
  email: emailSchema,
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(3, "Nhập chủ đề").max(150),
  message: z.string().trim().min(10, "Nội dung tối thiểu 10 ký tự").max(3000),
  /** Bẫy bot: trường ẩn phải để trống */
  website: z.string().max(0).optional(),
});

export const CONTACT_STATUS_LABELS: Record<string, string> = { NEW: "Mới", IN_PROGRESS: "Đang xử lý", DONE: "Đã xử lý" };
