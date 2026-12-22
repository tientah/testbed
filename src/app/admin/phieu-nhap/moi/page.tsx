import type { Metadata } from "next";
import { ReceiptForm } from "@/components/admin/inventory/ReceiptForm";
import { NoPermission, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listSuppliers } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Tạo phiếu kho" };

export default async function NewReceiptPage({ searchParams }: PageProps<"/admin/phieu-nhap/moi">) {
  const user = await requireAdminPage("/admin/phieu-nhap/moi");
  if (!hasPermission(user.role, "inventory:manage")) return <NoPermission />;
  const type = (await searchParams).type === "ADJUSTMENT" ? "ADJUSTMENT" : "IMPORT";
  return (
    <>
      <PageHeader
        title={type === "IMPORT" ? "Tạo phiếu nhập kho" : "Tạo phiếu điều chỉnh kho"}
        description={type === "IMPORT" ? "Sản phẩm quản lý serial/IMEI phải nhập đủ serial." : "Số dương: tăng tồn; số âm: giảm tồn (sản phẩm có serial: chọn serial chuyển sang lỗi/hỏng)."}
        back={{ href: "/admin/phieu-nhap", label: "Phiếu kho" }}
      />
      <ReceiptForm type={type} suppliers={await listSuppliers()} />
    </>
  );
}
