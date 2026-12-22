import type { Metadata } from "next";
import { EMPTY_PRODUCT, ProductForm } from "@/components/admin/product/ProductForm";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminBrands, listAdminCategories } from "@/server/services/admin/catalog.admin";

export const metadata: Metadata = { title: "Thêm sản phẩm" };

export default async function NewProductPage() {
  const user = await requireAdminPage("/admin/san-pham/moi");
  if (!hasPermission(user.role, "product:manage")) return <NoPermission />;
  const [categories, brands] = await Promise.all([listAdminCategories(), listAdminBrands()]);
  return (
    <>
      <PageHeader title="Thêm sản phẩm" back={{ href: "/admin/san-pham", label: "Sản phẩm" }} />
      <ProductForm initial={EMPTY_PRODUCT} categories={categories} brands={brands} canManage />
    </>
  );
}
