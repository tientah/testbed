import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { SERIAL_STATUS_LABELS } from "@/lib/admin-labels";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listSerials } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Serial / IMEI" };

const TONE = { IN_STOCK: "green", SOLD: "blue", DEFECTIVE: "red", RETURNED: "amber", RESERVED: "indigo" } as const;

export default async function SerialsPage({ searchParams }: PageProps<"/admin/serial">) {
  const user = await requireAdminPage("/admin/serial");
  if (!hasPermission(user.role, "inventory:view")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listSerials({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Serial / IMEI" description={`${data.total.toLocaleString("vi-VN")} serial`} />
      <ListToolbar searchPlaceholder="Tìm serial / IMEI…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(SERIAL_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]} />
      <Table>
        <thead><tr><Th>Serial / IMEI</Th><Th>Sản phẩm</Th><Th>Trạng thái</Th><Th>Phiếu nhập</Th><Th>Đơn hàng</Th><Th>Hết bảo hành</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={6} />}
          {data.items.map((s) => (
            <tr key={s.id}>
              <Td className="font-mono text-xs">{s.serial}</Td>
              <Td>{s.productName}<span className="block font-mono text-xs text-muted-foreground">{s.sku}</span></Td>
              <Td><Pill tone={TONE[s.status as keyof typeof TONE] ?? "gray"}>{SERIAL_STATUS_LABELS[s.status] ?? s.status}</Pill></Td>
              <Td>{s.receiptId ? <Link className="text-primary hover:underline" href={`/admin/phieu-nhap/${s.receiptId}`}>{s.receiptCode}</Link> : "—"}</Td>
              <Td>{s.orderCode ? <Link className="text-primary hover:underline" href={`/admin/don-hang/${s.orderCode}`}>{s.orderCode}</Link> : "—"}</Td>
              <Td>{s.warrantyEnd ? formatDate(s.warrantyEnd) : "—"}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/serial" searchParams={{ q, status }} /></div>
    </>
  );
}
