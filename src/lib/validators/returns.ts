import { z } from "zod";
import { uploadedUrl } from "./interaction";

export const RETURN_REASONS = ["Sản phẩm lỗi do nhà sản xuất", "Giao sai sản phẩm / sai phiên bản", "Sản phẩm không đúng mô tả", "Thiếu phụ kiện / quà tặng", "Hư hỏng khi vận chuyển", "Lý do khác"] as const;

export const returnRequestSchema = z.object({
  orderCode: z.string().min(1),
  type: z.enum(["EXCHANGE", "REFUND"]),
  reason: z.string().trim().min(3, "Chọn lý do").max(200),
  description: z.string().trim().max(2000).optional(),
  images: z.array(uploadedUrl).max(6).default([]),
  items: z
    .array(z.object({ orderItemId: z.string().min(1), quantity: z.number().int().min(1), serialIds: z.array(z.string()).optional() }))
    .min(1, "Chọn ít nhất một sản phẩm"),
});
export type ReturnRequestInput = z.output<typeof returnRequestSchema>;

export const returnReceiveSchema = z.object({
  items: z.array(z.object({ returnItemId: z.string(), condition: z.enum(["RESTOCK", "DEFECTIVE"]) })).min(1),
  note: z.string().trim().max(500).optional(),
});
export const returnCompleteSchema = z.object({
  refundMethod: z.enum(["BANK_TRANSFER", "GATEWAY", "CASH"]).optional(),
  refundShipping: z.boolean().default(false),
  note: z.string().trim().max(500).optional(),
});
export const returnRejectSchema = z.object({ reason: z.string().trim().min(3, "Nhập lý do từ chối").max(500) });
