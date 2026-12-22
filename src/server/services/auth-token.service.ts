/**
 * Token xác thực email / đặt lại mật khẩu — docs/03 mục 11.
 * Token ngẫu nhiên 32 byte; DB chỉ lưu SHA-256 (lộ DB không dùng được token); dùng một lần.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/server/db";
import { queueMail } from "@/server/mailer";
import { resetPasswordMail, verifyEmailMail } from "@/server/mail-templates";
import { hashPassword } from "./auth.service";
import { AppError } from "@/lib/errors";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const newToken = () => randomBytes(32).toString("hex");

const VERIFY_TTL = 24 * 3600_000;
const RESET_TTL = 30 * 60_000;

export async function sendVerificationEmail(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, emailVerifiedAt: true } });
  if (!u || u.emailVerifiedAt) return;
  const token = newToken();
  await db.emailVerificationToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + VERIFY_TTL) } });
  queueMail(verifyEmailMail(u.email, u.name, token));
}

export async function verifyEmailToken(token: string): Promise<"ok" | "invalid" | "expired"> {
  if (!/^[a-f0-9]{64}$/.test(token)) return "invalid";
  const t = await db.emailVerificationToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!t) return "invalid";
  if (t.usedAt) return "ok"; // bấm lại liên kết cũ: đã xác thực rồi
  if (t.expiresAt < new Date()) return "expired";
  await db.$transaction([
    db.emailVerificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    db.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } }),
  ]);
  return "ok";
}

/** Luôn "thành công" với nơi gọi — không lộ email nào đã đăng ký */
export async function requestPasswordReset(email: string) {
  const u = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, status: true, deletedAt: true } });
  if (!u || u.deletedAt || u.status !== "ACTIVE") return;
  const token = newToken();
  await db.passwordResetToken.create({ data: { userId: u.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL) } });
  queueMail(resetPasswordMail(u.email, u.name, token));
}

export async function resetPassword(token: string, password: string) {
  const t = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!t || t.usedAt || t.expiresAt < new Date()) throw new AppError("VALIDATION_ERROR", "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn", { field: "token" });
  const passwordHash = await hashPassword(password);
  await db.$transaction([
    db.passwordResetToken.updateMany({ where: { userId: t.userId, usedAt: null }, data: { usedAt: new Date() } }),
    // Hủy mọi phiên đăng nhập khác; mở khóa đăng nhập sai; đặt lại qua email = email đã xác thực
    db.user.update({
      where: { id: t.userId },
      data: { passwordHash, sessionVersion: { increment: 1 }, failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: new Date() },
    }),
  ]);
}
