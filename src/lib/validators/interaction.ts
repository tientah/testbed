import { z } from "zod";

const uploadedUrl = z.string().regex(/^\/uploads\/[a-z]+\/\d{4}\/\d{2}\/[a-f0-9]+\.webp$/, "Ảnh không hợp lệ");

export const reviewInputSchema = z.object({
  orderItemId: z.string().min(1),
  rating: z.number().int().min(1, "Chọn số sao").max(5),
  content: z.string().trim().min(10, "Nội dung đánh giá tối thiểu 10 ký tự").max(2000, "Tối đa 2000 ký tự"),
  images: z.array(uploadedUrl).max(5, "Tối đa 5 ảnh").default([]),
});

export const questionInputSchema = z.object({
  productId: z.string().min(1),
  content: z.string().trim().min(10, "Câu hỏi tối thiểu 10 ký tự").max(1000, "Tối đa 1000 ký tự"),
});

export const replySchema = z.object({ content: z.string().trim().min(2, "Nhập nội dung").max(2000) });
export const moderateSchema = z.object({ status: z.enum(["APPROVED", "HIDDEN", "PENDING"]) });

export { uploadedUrl };
