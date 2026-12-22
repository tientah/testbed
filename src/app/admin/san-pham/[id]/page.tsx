import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/ActionButton";
import { ProductForm } from "@/components/admin/product/ProductForm";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { AppError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminBrands, listAdminCategories } from "@/server/services/admin/catalog.admin";
import { getProductForEdit } from "@/server/services/admin/product.admin";

export const metadata: Metadata = { title: "Sửa sản phẩm" };

export default async function EditProductPage({ params }: PageProps<"/admin/san-pham/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/san-pham/${id}`);
  if (!hasPermission(user.role, "product:view")) return <NoPermission />;
  const [p, categories, brands] = await Promise.all([
    getProductForEdit(id).catch((e) => {
      if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
      throw e;
    }),
    listAdminCategories(),
    listAdminBrands(),
  ]);
  const canManage = hasPermission(user.role, "product:manage");
  return (
    <>
      <PageHeader
        title={p.input.name}
        back={{ href: "/admin/san-pham", label: "Sản phẩm" }}
        actions={
          <>
            {p.input.status === "ACTIVE" && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/san-pham/${p.input.slug}`} target="_blank">Xem trên cửa hàng ↗</Link>
              </Button>
            )}
            {canManage && (
              <ActionButton url={`/api/admin/products/${id}`} method="DELETE" variant="destructive" confirm="Xóa sản phẩm này?" success="Đã xóa sản phẩm" redirectTo="/admin/san-pham">
                Xóa
              </ActionButton>
            )}
          </>
        }
      />
      <ProductForm key={id} productId={id} initial={p.input} categories={categories} brands={brands} stockByVariant={p.stockByVariant} canManage={canManage} />
    </>
  );
}
