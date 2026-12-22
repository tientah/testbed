/**
 * Đăng ký và xác thực mật khẩu — docs/03-luong-nghiep-vu.md mục 11.
 */
import "server-only";
import bcrypt from "bcryptjs";
import { LIMITS } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import type { RegisterInput } from "@/lib/validators/auth";
import { db, type Db } from "@/server/db";
import { RATE_LIMITS, hitRateLimit, isRateLimited } from "@/server/rate-limit";

const BCRYPT_COST = 12;

// Hash giả để so sánh khi email không tồn tại → thời gian phản hồi như nhau, không lộ email nào đã đăng ký
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_COST);

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function registerCustomer(input: RegisterInput, client: Db = db) {
  const existing = await client.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) {
    throw new AppError("CONFLICT", "Email này đã được đăng ký", { field: "email" });
  }

  const user = await client.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      role: "CUSTOMER",
    },
    select: { id: true, name: true, email: true },
  });
  const { sendVerificationEmail } = await import("./auth-token.service");
  await sendVerificationEmail(user.id).catch((e) => console.error("[auth] gửi email xác thực:", e));
  return user;
}

export type AuthFailureCode = "invalid" | "locked" | "blocked" | "rate_limited";

export class AuthFailure extends Error {
  constructor(readonly code: AuthFailureCode) {
    super(code);
  }
}

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  sessionVersion: number;
};

/**
 * Kiểm tra email + mật khẩu.
 * - Sai 5 lần liên tiếp → khóa đăng nhập 15 phút
 * - Giới hạn số lần đăng nhập THẤT BẠI theo IP (đăng nhập thành công không bị tính,
 *   để nhiều người dùng chung một IP — văn phòng, NAT — không chặn lẫn nhau)
 */
export async function verifyCredentials(
  email: string,
  password: string,
  ip: string,
  client: Db = db,
): Promise<AuthenticatedUser> {
  const rlKey = `login:ip:${ip}`;
  if (await isRateLimited(rlKey, RATE_LIMITS.login, client)) throw new AuthFailure("rate_limited");
  const fail = async (code: AuthFailureCode): Promise<never> => {
    await hitRateLimit(rlKey, RATE_LIMITS.login, client);
    throw new AuthFailure(code);
  };

  const user = await client.user.findUnique({ where: { email } });

  if (!user || user.deletedAt || !user.passwordHash) {
    await bcrypt.compare(password, DUMMY_HASH);
    return fail("invalid");
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) throw new AuthFailure("locked");

  const ok = await bcrypt.compare(password, user.passwordHash);

  if (!ok) {
    const failed = user.failedLoginCount + 1;
    const lock = failed >= LIMITS.loginMaxFailures;
    await client.user.update({
      where: { id: user.id },
      data: lock
        ? { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LIMITS.loginLockMinutes * 60_000) }
        : { failedLoginCount: failed },
    });
    return fail(lock ? "locked" : "invalid");
  }

  // Chỉ báo tài khoản bị chặn khi đã nhập đúng mật khẩu, tránh lộ trạng thái tài khoản
  if (user.status !== "ACTIVE") throw new AuthFailure("blocked");

  if (user.failedLoginCount > 0 || user.lockedUntil) {
    await client.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}

/**
 * Đăng nhập Google:
 * - Email trùng tài khoản đã xác thực → liên kết.
 * - Trùng tài khoản chưa xác thực → từ chối, yêu cầu đăng nhập bằng mật khẩu trước.
 * - Chưa có → tạo tài khoản khách hàng (email coi như đã xác thực bởi Google).
 */
export async function linkGoogleAccount(p: { email: string; emailVerified: boolean; name: string; providerAccountId: string }, client: Db = db): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!p.email || !p.emailVerified) return { ok: false, error: "AccessDenied" };
  const linked = await client.account.findUnique({ where: { provider_providerAccountId: { provider: "google", providerAccountId: p.providerAccountId } }, include: { user: true } });
  if (linked) return linked.user.status === "ACTIVE" && !linked.user.deletedAt ? { ok: true } : { ok: false, error: "google_blocked" };

  const existing = await client.user.findUnique({ where: { email: p.email } });
  if (existing) {
    if (existing.status !== "ACTIVE" || existing.deletedAt) return { ok: false, error: "google_blocked" };
    if (!existing.emailVerifiedAt) return { ok: false, error: "google_unverified" };
    await client.account.create({ data: { userId: existing.id, type: "oidc", provider: "google", providerAccountId: p.providerAccountId } });
    return { ok: true };
  }
  await client.user.create({
    data: {
      email: p.email,
      name: p.name.slice(0, 100),
      role: "CUSTOMER",
      emailVerifiedAt: new Date(),
      accounts: { create: { type: "oidc", provider: "google", providerAccountId: p.providerAccountId } },
    },
  });
  return { ok: true };
}
