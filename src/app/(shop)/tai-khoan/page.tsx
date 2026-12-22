import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { ProfileForm } from "@/components/account/ProfileForm";
import { requireUserPage } from "@/server/auth/session";
import { getProfile } from "@/server/services/profile.service";

export const metadata: Metadata = { title: "Hồ sơ của tôi" };

export default function AccountPage() {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <h1 className="text-xl font-bold">Hồ sơ của tôi</h1>
      <Suspense fallback={<div className="h-72 max-w-xl animate-pulse rounded-xl bg-muted" />}>
        <Profile />
      </Suspense>
    </section>
  );
}

async function Profile() {
  const user = await requireUserPage("/tai-khoan");
  const p = await getProfile(user.id);
  return (
    <>
      {!p.emailVerifiedAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <span>Email của bạn chưa được xác thực.</span>
          <ActionButton url="/api/me/resend-verification" success="Đã gửi email xác thực, vui lòng kiểm tra hộp thư">Gửi lại email xác thực</ActionButton>
        </div>
      )}
      <ProfileForm initial={p} />
    </>
  );
}
