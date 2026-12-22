/**
 * Xác định "chủ" giỏ hàng — docs/03-luong-nghiep-vu.md mục 10.
 * - Đã đăng nhập: giỏ theo userId (và gộp giỏ khách vãng lai nếu còn cookie).
 * - Khách vãng lai: giỏ theo cookie `cartId` (UUID, 30 ngày).
 * Chỉ route handler / server action mới được ghi cookie → dùng `ensure: true` ở đó.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/server/auth/session";
import { mergeGuestCart, type CartOwner } from "@/server/services/cart.service";

const COOKIE = "cartId";
const MAX_AGE = 30 * 24 * 60 * 60;
const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function getCartOwner(opts: { ensure: true }): Promise<CartOwner>;
export async function getCartOwner(opts?: { ensure?: false }): Promise<CartOwner | null>;
export async function getCartOwner({ ensure = false }: { ensure?: boolean } = {}): Promise<CartOwner | null> {
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  const raw = jar.get(COOKIE)?.value;
  const sessionId = raw && UUID_RE.test(raw) ? raw : undefined;

  if (user) {
    if (sessionId) {
      await mergeGuestCart(sessionId, user.id);
      if (ensure) jar.delete(COOKIE);
    }
    return { userId: user.id };
  }

  if (sessionId) return { sessionId };
  if (!ensure) return null;

  const fresh = randomUUID();
  jar.set(COOKIE, fresh, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: MAX_AGE, path: "/" });
  return { sessionId: fresh };
}
