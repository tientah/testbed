import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { ProductTable } from "@/components/admin/product/ProductTable";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { PriceImport } from "@/components/admin/product/PriceImport";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminBrands, listAdminCategories } from "@/server/services/admin/catalog.admin";
import { listAdminProducts } from "@/server/services/admin/product.admin";

export const metadata: Metadata = { title: "Sản phẩm" };

const str = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/san-pham">) {
  const user = await requireAdminPage("/admin/san-pham");
  if (!hasPermission(user.role, "product:view")) return <NoPermission />;
  const sp = await searchParams;
  const stock = str(sp.stock);
  const query = {
    q: str(sp.q),
    categoryId: str(sp.categoryId),
    brandId: str(sp.brandId),
    status: str(sp.status),
    stock: stock === "low" || stock === "out" ? stock : undefined,
    page: Number(sp.page) || 1,
  } as const;
  const [data, categories, brands] = await Promise.all([listAdminProducts(query), listAdminCategories(), listAdminBrands()]);
  const canManage = hasPermission(user.role, "product:manage");

  return (
    <>
      <PageHeader
        title="Sản phẩm"
        description={`${data.total} sản phẩm`}
        actions={
          canManage && (
            <>
              <PriceImport />
              <Button asChild>
                <Link href="/admin/san-pham/moi">
                  <Plus /> Thêm sản phẩm
                </Link>
              </Button>
            </>
          )
        }
      />
      <ListToolbar
        searchPlaceholder="Tìm theo tên, SKU…"
        filters={[
          { key: "categoryId", label: "Danh mục", options: categories.map((c) => ({ value: c.id, label: `${"— ".repeat(c.depth)}${c.name}` })) },
          { key: "brandId", label: "Hãng", options: brands.map((b) => ({ value: b.id, label: b.name })) },
          { key: "status", label: "Trạng thái", options: [{ value: "ACTIVE", label: "Đang bán" }, { value: "DRAFT", label: "Nháp" }, { value: "HIDDEN", label: "Đang ẩn" }] },
          { key: "stock", label: "Kho", options: [{ value: "low", label: "Sắp hết" }, { value: "out", label: "Hết hàng" }] },
        ]}
      />
      <ProductTable rows={data.items} canManage={canManage} />
      <div className="mt-4">
        <Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/san-pham" searchParams={Object.fromEntries(Object.entries(query).map(([k, v]) => [k, v === undefined ? undefined : String(v)]))} />
      </div>
    </>
  );
}
