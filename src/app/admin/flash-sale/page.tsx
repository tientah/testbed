import type { Metadata } from "next";
import { FlashSaleManager } from "@/components/admin/marketing/PromotionManagers";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listFlashSales } from "@/server/services/admin/promotion.admin";

export const metadata: Metadata = { title: "Flash sale" };

export default async function FlashSalePage() {
  const user = await requireAdminPage("/admin/flash-sale");
  if (!hasPermission(user.role, "marketing:manage")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Flash sale" description="Giá sale có giới hạn thời gian và số suất. Không cộng dồn với combo; voucher áp được hay không tùy cờ của voucher." />
      <FlashSaleManager rows={await listFlashSales()} />
    </>
  );
}
