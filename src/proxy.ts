import NextAuth from "next-auth";
import { authConfig } from "@/server/auth/auth.config";

const { auth } = NextAuth(authConfig);

/** Chặn sớm /admin và /tai-khoan theo JWT — logic nằm ở callbacks.authorized trong auth.config.ts */
export default auth;

export const config = {
  matcher: ["/admin/:path*", "/tai-khoan/:path*", "/dang-nhap", "/dang-ky"],
};
