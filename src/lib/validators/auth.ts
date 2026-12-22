import { z } from "zod";
import { VN_PHONE_REGEX, normalizePhone } from "@/lib/text";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Email không hợp lệ").max(254, "Email quá dài"));

export const passwordSchema = z
  .string()
  .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
  // bcrypt chỉ dùng 72 byte đầu
  .max(72, "Mật khẩu tối đa 72 ký tự")
  .regex(/[A-Za-z]/, "Mật khẩu phải có chữ cái")
  .regex(/\d/, "Mật khẩu phải có chữ số");

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .pipe(z.string().regex(VN_PHONE_REGEX, "Số điện thoại phải gồm 10 số, bắt đầu bằng 0"));

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Họ tên quá ngắn").max(100, "Họ tên quá dài"),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  // Không áp quy tắc độ mạnh khi đăng nhập, chỉ giới hạn độ dài
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(72),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, "Liên kết không hợp lệ"), password: passwordSchema });
