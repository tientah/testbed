import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { RECEIPT_TYPE_LABELS } from "@/lib/admin-labels";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listReceipts } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Phiếu kho" };

export default async function ReceiptsPage({ searchParams }: PageProps<"/admin/phieu-nhap">) {
  const user = await requireAdminPage("/admin/phieu-nhap");
  if (!hasPermission(user.role, "inventory:view")) return <NoPermission />;
  const sp = await searchParams;
  const type = typeof sp.type === "string" ? sp.type : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listReceipts({ type, status, page: Number(sp.page) || 1 });
  const canManage = hasPermission(user.role, "inventory:manage");
  return (
    <>
      <PageHeader
        title="Phiếu nhập / điều chỉnh kho"
        actions={canManage && (
          <>
            <Button asChild variant="outline"><Link href="/admin/phieu-nhap/moi?type=ADJUSTMENT">Phiếu điều chỉnh</Link></Button>
            <Button asChild><Link href="/admin/phieu-nhap/moi">Phiếu nhập</Link></Button>
          </>
        )}
      />
      <ListToolbar
        filters={[
          { key: "type", label: "Loại", options: [{ value: "IMPORT", label: "Phiếu nhập" }, { value: "ADJUSTMENT", label: "Điều chỉnh" }] },
          { key: "status", label: "Trạng thái", options: [{ value: "DRAFT", label: "Nháp" }, { value: "CONFIRMED", label: "Đã xác nhận" }] },
        ]}
      />
      <Table>
        <thead>
          <tr><Th>Mã</Th><Th>Loại</Th><Th>Nhà cung cấp</Th><Th className="text-right">Dòng / SL</Th><Th className="text-right">Giá trị</Th><Th>Người tạo</Th><Th>Ngày</Th><Th>Trạng thái</Th></tr>
        </thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={8} />}
          {data.items.map((r) => (
            <tr key={r.id}>
              <Td><Link href={`/admin/phieu-nhap/${r.id}`} className="font-medium text-primary hover:underline">{r.code}</Link></Td>
              <Td>{RECEIPT_TYPE_LABELS[r.type]}</Td>
              <Td>{r.supplierName ?? "—"}</Td>
              <Td className="text-right">{r.lineCount} / {r.totalQty}</Td>
              <Td className="text-right">{r.totalCost ? formatVND(r.totalCost) : "—"}</Td>
              <Td>{r.createdBy}</Td>
              <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
              <Td>{r.status === "CONFIRMED" ? <Pill tone="green">Đã xác nhận</Pill> : <Pill tone="amber">Nháp</Pill>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/phieu-nhap" searchParams={{ type, status }} /></div>
    </>
  );
}
