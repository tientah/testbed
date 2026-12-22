import type { Metadata } from "next";
import { BrandManager } from "@/components/admin/catalog/BrandManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminBrands } from "@/server/services/admin/catalog.admin";

export const metadata: Metadata = { title: "Thương hiệu" };

export default async function BrandsPage() {
  const user = await requireAdminPage("/admin/thuong-hieu");
  if (!hasPermission(user.role, "product:view")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Thương hiệu" />
      <BrandManager rows={await listAdminBrands()} canManage={hasPermission(user.role, "product:manage")} />
    </>
  );
}
