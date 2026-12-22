/**
 * Cấu hình Auth.js dùng chung cho proxy và server.
 * KHÔNG import DB hay bcrypt ở đây: proxy chỉ cần đọc JWT.
 */
import type { NextAuthConfig } from "next-auth";
import { isAdminRole } from "@/lib/constants";

export const LOGIN_PATH = "/dang-nhap";

export const authConfig = {
  pages: { signIn: LOGIN_PATH },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id!;
        token.role = user.role;
        token.sv = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      // Ép kiểu rõ ràng: augmentation của "@auth/core/jwt" có thể không áp dụng khi npm cài @auth/core lồng trong next-auth
      const t = token as { uid?: string; role?: string; sv?: number };
      session.user.id = t.uid ?? "";
      session.user.role = t.role ?? "CUSTOMER";
      session.user.sessionVersion = t.sv ?? 0;
      return session;
    },
    /**
     * Chặn sớm ở proxy — chỉ để UX tốt hơn.
     * Quyền thật luôn được kiểm tra lại ở server (requireUser / requirePermission).
     */
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const loggedIn = !!auth?.user;

      if (pathname.startsWith("/admin")) {
        if (!loggedIn) return false; // → chuyển tới trang đăng nhập kèm callbackUrl
        if (!isAdminRole(auth.user.role)) return Response.redirect(new URL("/", request.nextUrl));
        return true;
      }
      if (pathname.startsWith("/tai-khoan")) return loggedIn;

      // Đã đăng nhập thì không vào lại trang đăng nhập/đăng ký
      if (loggedIn && (pathname === LOGIN_PATH || pathname === "/dang-ky")) {
        return Response.redirect(new URL("/", request.nextUrl));
      }
      return true;
    },
  },
} satisfies NextAuthConfig;
