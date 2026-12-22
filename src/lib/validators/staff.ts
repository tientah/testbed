import { z } from "zod";
import { ADMIN_ROLES } from "@/lib/constants";
import { emailSchema, passwordSchema } from "./auth";

export const staffCreateSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(2, "Nhập họ tên").max(100),
  role: z.enum(ADMIN_ROLES),
  password: passwordSchema,
});
export const staffUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(ADMIN_ROLES).optional(),
  status: z.enum(["ACTIVE", "BLOCKED"]).optional(),
  password: passwordSchema.optional(),
});
