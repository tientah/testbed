import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/PasswordResetForms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Quên mật khẩu</CardTitle>
        <CardDescription>Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.</CardDescription>
      </CardHeader>
      <CardContent><ForgotPasswordForm /></CardContent>
    </Card>
  );
}
