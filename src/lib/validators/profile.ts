import { z } from "zod";
import { GENDERS } from "@/lib/constants";
import { passwordSchema, phoneSchema } from "./auth";

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Họ tên quá ngắn").max(100, "Họ tên quá dài"),
  phone: phoneSchema,
  birthday: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sinh không hợp lệ")
    .refine((s) => {
      const d = new Date(`${s}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d < new Date() && d.getUTCFullYear() >= 1900;
    }, "Ngày sinh không hợp lệ")
    .nullable()
    .optional(),
  gender: GENDERS.schema.nullable().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại").max(72),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Mật khẩu mới phải khác mật khẩu hiện tại",
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
