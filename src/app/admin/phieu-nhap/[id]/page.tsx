import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/ActionButton";
import { ReceiptForm } from "@/components/admin/inventory/ReceiptForm";
import { NoPermission, PageHeader, Panel, Pill, Table, Td, Th } from "@/components/admin/ui";
import { RECEIPT_TYPE_LABELS } from "@/lib/admin-labels";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getReceipt, listSuppliers } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Phiếu kho" };

export default async function ReceiptPage({ params }: PageProps<"/admin/phieu-nhap/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/phieu-nhap/${id}`);
  if (!hasPermission(user.role, "inventory:view")) return <NoPermission />;
  const r = await getReceipt(id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const canManage = hasPermission(user.role, "inventory:manage");
  const header = (
    <PageHeader
      title={`${RECEIPT_TYPE_LABELS[r.type]} ${r.code}`}
      description={`Tạo bởi ${r.createdBy} lúc ${formatDateTime(r.createdAt)}${r.confirmedAt ? ` · Xác nhận ${formatDateTime(r.confirmedAt)}` : ""}`}
      back={{ href: "/admin/phieu-nhap", label: "Phiếu kho" }}
      actions={
        <>
          {r.status === "CONFIRMED" ? <Pill tone="green">Đã xác nhận</Pill> : <Pill tone="amber">Nháp</Pill>}
          {canManage && r.status === "DRAFT" && (
            <ActionButton url={`/api/admin/stock-receipts/${id}`} method="DELETE" variant="destructive" confirm="Xóa phiếu nháp này?" redirectTo="/admin/phieu-nhap" success="Đã xóa">Xóa nháp</ActionButton>
          )}
        </>
      }
    />
  );

  if (r.status === "DRAFT" && canManage) {
    return (
      <>
        {header}
        <ReceiptForm
          receiptId={id}
          type={r.type}
          suppliers={await listSuppliers()}
          initial={{ supplierId: r.supplierId, note: r.note, lines: r.items.map((i) => ({ ...i, serialText: i.serials.join("\n") })) }}
        />
      </>
    );
  }

  return (
    <>
      {header}
      <div className="space-y-4">
        {(r.supplierName || r.note) && (
          <Panel>
            <p className="text-sm">{r.supplierName && <>Nhà cung cấp: <strong>{r.supplierName}</strong>. </>}{r.note}</p>
          </Panel>
        )}
        <Table>
          <thead><tr><Th>SKU</Th><Th>Sản phẩm</Th><Th className="text-right">Số lượng</Th><Th className="text-right">Giá nhập</Th><Th>{r.type === "IMPORT" ? "Serial" : "Lý do / Serial"}</Th></tr></thead>
          <tbody>
            {r.items.map((i) => (
              <tr key={i.variantId}>
                <Td className="font-mono text-xs">{i.sku}</Td>
                <Td>{i.productName} <span className="text-muted-foreground">({i.name})</span></Td>
                <Td className="text-right">{i.quantity > 0 && r.type === "ADJUSTMENT" ? `+${i.quantity}` : i.quantity}</Td>
                <Td className="text-right">{i.unitCost ? formatVND(i.unitCost) : "—"}</Td>
                <Td className="max-w-md text-xs">
                  {i.reason && <p>{i.reason}</p>}
                  {i.serials.length > 0 && <details><summary className="cursor-pointer text-primary">{i.serials.length} serial</summary><p className="mt-1 font-mono break-all">{i.serials.join(", ")}</p></details>}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
