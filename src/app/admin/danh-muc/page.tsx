import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/catalog/CategoryManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminCategories } from "@/server/services/admin/catalog.admin";

export const metadata: Metadata = { title: "Danh mục" };

export default async function CategoriesPage() {
  const user = await requireAdminPage("/admin/danh-muc");
  if (!hasPermission(user.role, "product:view")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Danh mục" description="Cây danh mục tối đa 3 cấp. Danh mục con kế thừa bộ thông số của danh mục gốc." />
      <CategoryManager rows={await listAdminCategories()} canManage={hasPermission(user.role, "product:manage")} />
    </>
  );
}
