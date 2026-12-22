import { z } from "zod";
import { phoneSchema } from "./auth";

export const warrantyTicketInputSchema = z.object({
  serial: z.string().trim().toUpperCase().min(4, "Nhập serial/IMEI").max(40),
  customerName: z.string().trim().min(2, "Nhập tên khách").max(100),
  customerPhone: phoneSchema,
  issue: z.string().trim().min(5, "Mô tả lỗi khách báo").max(1000),
  deviceCondition: z.string().trim().max(500).optional(),
  accessories: z.string().trim().max(300).optional(),
  images: z.array(z.string()).max(6).default([]),
  expectedReturnAt: z.coerce.date().nullable().optional(),
});
export type WarrantyTicketInput = z.output<typeof warrantyTicketInputSchema>;

export const warrantyTransitionSchema = z.object({
  to: z.enum(["PROCESSING", "WAITING_PARTS", "DONE", "REJECTED", "RETURNED"]),
  note: z.string().trim().max(1000).optional(),
  resolution: z.enum(["REPAIR", "REPLACE"]).optional(),
  replacementSerialId: z.string().optional(),
  cost: z.number().int().min(0).nullable().optional(),
  expectedReturnAt: z.coerce.date().nullable().optional(),
});
export type WarrantyTransitionInput = z.output<typeof warrantyTransitionSchema>;
