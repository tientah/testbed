import { z } from "zod";
import { phoneSchema } from "./auth";

export const installmentRequestSchema = z.object({
  variantId: z.string().min(1),
  fullName: z.string().trim().min(2, "Nhập họ tên").max(100),
  phone: phoneSchema,
  idNumber: z.string().trim().regex(/^(\d{9}|\d{12})$/, "CCCD/CMND gồm 9 hoặc 12 chữ số").optional().or(z.literal("").transform(() => undefined)),
  downPercent: z.number().int().min(0).max(80),
  termMonths: z.number().int().min(1).max(36),
});

export const INSTALLMENT_STATUS_LABELS: Record<string, string> = { NEW: "Mới", CONTACTED: "Đã liên hệ", APPROVED: "Đồng ý — đã lên đơn", REJECTED: "Không đủ điều kiện / hủy" };
export const installmentUpdateSchema = z.object({ status: z.enum(["NEW", "CONTACTED", "APPROVED", "REJECTED"]), note: z.string().trim().max(1000).optional() });
