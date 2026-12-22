import type { Metadata } from "next";
import { StaffManager } from "@/components/admin/system/StaffManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listStaff } from "@/server/services/admin/staff.admin";

export const metadata: Metadata = { title: "Nhân viên" };

export default async function StaffPage() {
  const user = await requireAdminPage("/admin/nhan-vien");
  if (!hasPermission(user.role, "staff:manage")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Nhân viên & phân quyền" description="Quản lý: toàn quyền trừ cài đặt và nhân viên · Bán hàng: đơn, khách, đổi trả, nội dung · Kho: tồn kho, nhập kho, giao hàng." />
      <StaffManager rows={await listStaff()} meId={user.id} />
    </>
  );
}
