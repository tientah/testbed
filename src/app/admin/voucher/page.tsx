import type { Metadata } from "next";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { VoucherManager } from "@/components/admin/marketing/VoucherManager";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listVouchers, voucherScopeOptions } from "@/server/services/admin/marketing.admin";

export const metadata: Metadata = { title: "Mã giảm giá" };

export default async function VouchersPage({ searchParams }: PageProps<"/admin/voucher">) {
  const user = await requireAdminPage("/admin/voucher");
  if (!hasPermission(user.role, "marketing:manage")) return <NoPermission />;
  const sp = await searchParams;
  const [rows, opts] = await Promise.all([
    listVouchers({ q: typeof sp.q === "string" ? sp.q : undefined, state: typeof sp.state === "string" ? sp.state : undefined }),
    voucherScopeOptions(),
  ]);
  return (
    <>
      <PageHeader title="Mã giảm giá" description="Khách nhập mã ở bước thanh toán. Mỗi đơn dùng một mã." />
      <ListToolbar searchPlaceholder="Tìm mã…" filters={[{ key: "state", label: "Trạng thái", options: [{ value: "running", label: "Đang chạy" }, { value: "upcoming", label: "Sắp diễn ra" }, { value: "ended", label: "Hết hạn" }, { value: "off", label: "Đã tắt" }] }]} />
      <VoucherManager rows={rows} categories={opts.categories} products={opts.products} />
    </>
  );
}
