import type { Metadata } from "next";
import Link from "next/link";
import { SpecManager } from "@/components/admin/catalog/SpecManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { requireAdminPage } from "@/server/auth/session";
import { getSpecSchema, listAdminCategories } from "@/server/services/admin/catalog.admin";

export const metadata: Metadata = { title: "Bộ thông số" };

export default async function SpecsPage({ searchParams }: PageProps<"/admin/thong-so">) {
  const user = await requireAdminPage("/admin/thong-so");
  if (!hasPermission(user.role, "product:view")) return <NoPermission />;
  const roots = (await listAdminCategories()).filter((c) => !c.parentId);
  const sp = await searchParams;
  const selected = roots.find((r) => r.id === sp.category) ?? roots[0];
  const schema = selected ? await getSpecSchema(selected.id) : null;

  return (
    <>
      <PageHeader title="Bộ thông số kỹ thuật" description="Khai báo ở danh mục gốc; danh mục con và mọi sản phẩm trong đó dùng chung bộ này." />
      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="Danh mục gốc">
        {roots.map((r) => (
          <Link
            key={r.id}
            href={`/admin/thong-so?category=${r.id}`}
            aria-current={r.id === selected?.id ? "page" : undefined}
            className={cn("rounded-full border px-3 py-1.5 text-sm", r.id === selected?.id ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary")}
          >
            {r.name}
          </Link>
        ))}
      </nav>
      {schema && <SpecManager key={selected!.id} categoryId={selected!.id} groups={schema.groups} canManage={hasPermission(user.role, "product:manage")} />}
    </>
  );
}
