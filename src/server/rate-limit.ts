/**
 * Rate limit dạng "cửa sổ cố định", lưu trong bảng RateLimit.
 * Đủ dùng cho môi trường test với SQLite; khi lên production chuyển sang Redis (docs/06 mục 9).
 */
import "server-only";
import { AppError } from "@/lib/errors";
import { db, type Db } from "@/server/db";

export type RateLimitRule = { limit: number; windowSec: number };

export const RATE_LIMITS = {
  login: { limit: 10, windowSec: 15 * 60 },
  register: { limit: 5, windowSec: 60 * 60 },
  forgotPassword: { limit: 5, windowSec: 60 * 60 },
  lookup: { limit: 10, windowSec: 60 },
  userContent: { limit: 5, windowSec: 10 * 60 },
  checkout: { limit: 10, windowSec: 60 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfter: number };

export async function hitRateLimit(key: string, rule: RateLimitRule, client: Db = db): Promise<RateLimitResult> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + rule.windowSec * 1000);

  const row = await client.rateLimit.findUnique({ where: { key } });
  if (!row || row.resetAt <= now) {
    await client.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, resetAt },
      update: { count: 1, resetAt },
    });
    return { allowed: true, remaining: rule.limit - 1, retryAfter: 0 };
  }

  const updated = await client.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  const retryAfter = Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000);
  return {
    allowed: updated.count <= rule.limit,
    remaining: Math.max(0, rule.limit - updated.count),
    retryAfter,
  };
}

/** Chỉ kiểm tra, không tăng bộ đếm — dùng khi chỉ muốn đếm các lần thất bại */
export async function isRateLimited(key: string, rule: RateLimitRule, client: Db = db): Promise<boolean> {
  const row = await client.rateLimit.findUnique({ where: { key } });
  return !!row && row.resetAt > new Date() && row.count >= rule.limit;
}

/** Ném lỗi 429 nếu vượt giới hạn */
export async function enforceRateLimit(key: string, rule: RateLimitRule): Promise<void> {
  const result = await hitRateLimit(key, rule);
  if (!result.allowed) {
    throw new AppError("RATE_LIMITED", "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút", {
      retryAfter: result.retryAfter,
    });
  }
}
