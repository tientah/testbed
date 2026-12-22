/** Cookie lưu mã các đơn vừa đặt trên trình duyệt này — để khách vãng lai xem được trang đặt hàng thành công. */
import "server-only";
import { cookies } from "next/headers";

const COOKIE = "recentOrders";

export async function getRecentOrderCodes(): Promise<string[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  return raw ? raw.split(".").filter((c) => /^SN\d{6}[A-Z0-9]{5}$/.test(c)) : [];
}

/** Chỉ gọi trong route handler */
export async function rememberOrderCode(code: string) {
  const codes = [code, ...(await getRecentOrderCodes()).filter((c) => c !== code)].slice(0, 5);
  (await cookies()).set(COOKIE, codes.join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
}
