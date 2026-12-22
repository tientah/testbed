import type { Metadata } from "next";
import { BannerManager } from "@/components/admin/marketing/BannerManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminCategories } from "@/server/services/admin/catalog.admin";
import { listBanners } from "@/server/services/admin/marketing.admin";

export const metadata: Metadata = { title: "Banner" };

export default async function BannersPage() {
  const user = await requireAdminPage("/admin/banner");
  if (!hasPermission(user.role, "marketing:manage")) return <NoPermission />;
  const [rows, categories] = await Promise.all([listBanners(), listAdminCategories()]);
  return (
    <>
      <PageHeader title="Banner" description="Banner hết hạn hoặc tắt sẽ tự ẩn khỏi cửa hàng." />
      <BannerManager rows={rows.map((b) => ({ ...b, categoryName: b.category?.name ?? null }))} categories={categories} />
    </>
  );
}
