/**
 * Validate biến môi trường khi khởi động.
 * Thiếu biến bắt buộc → báo lỗi rõ ràng và dừng.
 * Các biến của tích hợp ngoài (Google, SMTP, VNPay, MoMo) là tùy chọn: thiếu thì tính năng tự tắt.
 */
import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("file:./prisma/dev.db"),
  APP_URL: z.url().default("http://localhost:3000"),

  AUTH_SECRET: z.string().min(32, "AUTH_SECRET phải dài ít nhất 32 ký tự (chạy: openssl rand -base64 32)"),
  AUTH_GOOGLE_ID: optional,
  AUTH_GOOGLE_SECRET: optional,

  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: optional,
  SMTP_PASS: optional,
  MAIL_FROM: z.string().default("ShopNow <no-reply@shopnow.local>"),

  VNPAY_TMN_CODE: optional,
  VNPAY_HASH_SECRET: optional,
  VNPAY_URL: optional,

  MOMO_PARTNER_CODE: optional,
  MOMO_ACCESS_KEY: optional,
  MOMO_SECRET_KEY: optional,
  MOMO_ENDPOINT: optional,

  CRON_SECRET: optional,
  /** "true" = cho phép trang giả lập thanh toán kể cả khi chạy production (CHỈ dùng để demo / nghiệm thu) */
  PAYMENT_SIMULATION: z.enum(["true", "false"]).optional(),
});

function loadEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Biến môi trường không hợp lệ:\n${issues}\nXem .env.example`);
  }
  return parsed.data;
}

export const env = loadEnv();

export const features = {
  google: !!(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET),
  email: !!env.SMTP_HOST,
  vnpay: !!(env.VNPAY_TMN_CODE && env.VNPAY_HASH_SECRET),
  momo: !!(env.MOMO_PARTNER_CODE && env.MOMO_ACCESS_KEY && env.MOMO_SECRET_KEY),
} as const;
