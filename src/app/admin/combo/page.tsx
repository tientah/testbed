import type { Metadata } from "next";
import { ComboManager } from "@/components/admin/marketing/PromotionManagers";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listCombos } from "@/server/services/admin/promotion.admin";

export const metadata: Metadata = { title: "Combo mua kèm" };

export default async function ComboPage() {
  const user = await requireAdminPage("/admin/combo");
  if (!hasPermission(user.role, "marketing:manage")) return <NoPermission />;
  return (
    <>
      <PageHeader title="Combo mua kèm" description="Mua sản phẩm chính kèm sản phẩm phụ thì sản phẩm phụ được giảm (mỗi chiếc, tối đa bằng số lượng sản phẩm chính)." />
      <ComboManager rows={await listCombos()} />
    </>
  );
}
