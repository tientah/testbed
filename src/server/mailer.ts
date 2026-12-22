/**
 * Gửi email (FE-60). Có SMTP_HOST → gửi thật qua nodemailer.
 * Không có (dev): ghi file HTML vào thư mục `mail-outbox/` và in tiêu đề ra console để xem link xác thực / đặt lại mật khẩu.
 * Lỗi gửi mail không được làm hỏng nghiệp vụ chính → nơi gọi dùng `queueMail` (bắt lỗi, ghi log).
 */
import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env, features } from "@/env";

export type Mail = { to: string; subject: string; html: string; text?: string };

let transporter: Transporter | null = null;
function getTransport(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: (env.SMTP_PORT ?? 587) === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transporter;
}

export const OUTBOX_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.MAIL_OUTBOX_DIR ?? path.join(process.cwd(), "mail-outbox"));

export async function sendMail(mail: Mail): Promise<void> {
  if (env.NODE_ENV === "test") return;
  if (features.email) {
    await getTransport().sendMail({ from: env.MAIL_FROM, ...mail });
    return;
  }
  await mkdir(OUTBOX_DIR, { recursive: true });
  const name = `${new Date().toISOString().replace(/[:.]/g, "-")}-${mail.to.replace(/[^a-z0-9@.]/gi, "_")}.html`;
  await writeFile(path.join(OUTBOX_DIR, name), `<!-- To: ${mail.to} | Subject: ${mail.subject} -->\n${mail.html}`);
  console.info(`[mail] (chưa cấu hình SMTP) → ${mail.to}: ${mail.subject} — xem mail-outbox/${name}`);
}

/** Gửi nền, không ném lỗi */
export function queueMail(mail: Mail | Promise<Mail | null>): void {
  Promise.resolve(mail)
    .then((m) => (m ? sendMail(m) : undefined))
    .catch((e) => console.error("[mail] gửi thất bại:", e));
}
