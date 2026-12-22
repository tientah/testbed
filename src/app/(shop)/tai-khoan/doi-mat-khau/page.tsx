import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

// Trang được proxy.ts bảo vệ (chưa đăng nhập → /dang-nhap); API kiểm tra lại phiên.
export default function ChangePasswordPage() {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <h1 className="text-xl font-bold">Đổi mật khẩu</h1>
      <ChangePasswordForm />
    </section>
  );
}
