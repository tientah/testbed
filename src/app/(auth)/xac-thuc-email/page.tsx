import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { verifyEmailToken } from "@/server/services/auth-token.service";

export const metadata: Metadata = { title: "Xác thực email", robots: { index: false } };

export default function VerifyEmailPage({ searchParams }: PageProps<"/xac-thuc-email">) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Xác thực email</CardTitle></CardHeader>
      <CardContent>
        <Suspense fallback={<p>Đang xác thực…</p>}>
          <Result searchParams={searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function Result({ searchParams }: Pick<PageProps<"/xac-thuc-email">, "searchParams">) {
  const token = (await searchParams).token;
  const r = typeof token === "string" ? await verifyEmailToken(token) : "invalid";
  if (r === "ok") {
    return (
      <div className="space-y-3" role="status">
        <p>✓ Email của bạn đã được xác thực. Cảm ơn bạn!</p>
        <Button asChild><Link href="/">Tiếp tục mua sắm</Link></Button>
      </div>
    );
  }
  return (
    <p role="alert">
      {r === "expired" ? "Liên kết đã hết hạn." : "Liên kết không hợp lệ."} Đăng nhập và vào{" "}
      <Link href="/tai-khoan" className="text-primary hover:underline">Tài khoản</Link> để gửi lại email xác thực.
    </p>
  );
}
