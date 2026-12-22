import type { Metadata } from "next";
import { SettingsTabs } from "@/components/admin/settings/SettingsForms";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getAllSettings } from "@/server/services/admin/settings.admin";
import { getProvinces } from "@/server/services/location.service";

export const metadata: Metadata = { title: "Cài đặt" };

export default async function SettingsPage() {
  const user = await requireAdminPage("/admin/cai-dat");
  if (!hasPermission(user.role, "settings:manage")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Cài đặt cửa hàng" description="Thay đổi có hiệu lực ngay cho đơn hàng mới." />
      <SettingsTabs settings={await getAllSettings()} provinces={getProvinces()} />
    </>
  );
}
