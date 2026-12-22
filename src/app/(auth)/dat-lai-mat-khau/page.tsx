import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Đặt lại mật khẩu", robots: { index: false } };

export default function ResetPasswordPage({ searchParams }: PageProps<"/dat-lai-mat-khau">) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Đặt mật khẩu mới</CardTitle></CardHeader>
      <CardContent>
        <Suspense>
          <Body searchParams={searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/dat-lai-mat-khau">, "searchParams">) {
  const token = (await searchParams).token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return <p>Liên kết không hợp lệ. <Link href="/quen-mat-khau" className="text-primary hover:underline">Gửi lại liên kết</Link></p>;
  }
  return <ResetPasswordForm token={token} />;
}
