import "server-only";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { env, features } from "@/env";
import { db } from "@/server/db";
import { loginSchema } from "@/lib/validators/auth";
import { getClientIp } from "@/server/http";
import { AuthFailure, linkGoogleAccount, verifyCredentials } from "@/server/services/auth.service";
import { authConfig } from "./auth.config";

/** Mã lỗi trả về client qua `signIn(...).code` */
class LoginError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) throw new LoginError("invalid");
        try {
          return await verifyCredentials(parsed.data.email, parsed.data.password, getClientIp(request.headers));
        } catch (e) {
          if (e instanceof AuthFailure) throw new LoginError(e.code);
          throw e;
        }
      },
    }),
    // FE-40: bật khi có AUTH_GOOGLE_ID/SECRET
    ...(features.google ? [Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET })] : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    /** Google: liên kết theo email — docs/03 mục 11 */
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      const r = await linkGoogleAccount({
        email: String(profile?.email ?? "").toLowerCase(),
        emailVerified: profile?.email_verified === true,
        name: String(profile?.name ?? profile?.email ?? "Khách hàng"),
        providerAccountId: account.providerAccountId,
      });
      return r.ok ? true : `/dang-nhap?error=${r.error}`;
    },
    async jwt(params) {
      // Đăng nhập Google: `user` là hồ sơ Google → thay bằng user trong DB
      if (params.account?.provider === "google" && params.user?.email) {
        const u = await db.user.findUnique({ where: { email: params.user.email.toLowerCase() } });
        if (u) params.user = { ...params.user, id: u.id, role: u.role, sessionVersion: u.sessionVersion };
      }
      return authConfig.callbacks.jwt(params);
    },
  },
});
