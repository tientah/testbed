import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { requireAdminPage } from "@/server/auth/session";
import { listTickets } from "@/server/services/admin/warranty.admin";

export const metadata: Metadata = { title: "Bảo hành" };

const TONE: Record<string, "blue" | "indigo" | "amber" | "green" | "red" | "gray"> = { RECEIVED: "blue", PROCESSING: "indigo", WAITING_PARTS: "amber", DONE: "green", REJECTED: "red", RETURNED: "gray" };

export default async function WarrantyTicketsPage({ searchParams }: PageProps<"/admin/bao-hanh">) {
  const user = await requireAdminPage("/admin/bao-hanh");
  if (!hasPermission(user.role, "warranty:view")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listTickets({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Phiếu bảo hành" actions={hasPermission(user.role, "warranty:manage") && <Button asChild><Link href="/admin/bao-hanh/moi">Tiếp nhận máy</Link></Button>} />
      <ListToolbar searchPlaceholder="Mã phiếu, serial, số điện thoại…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(WARRANTY_TICKET_LABELS).map(([value, label]) => ({ value, label })) }]} />
      <Table>
        <thead><tr><Th>Mã phiếu</Th><Th>Máy</Th><Th>Khách hàng</Th><Th>Ngày nhận</Th><Th>Hẹn trả</Th><Th>Loại</Th><Th>Trạng thái</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={7} />}
          {data.items.map((t) => (
            <tr key={t.id}>
              <Td><Link href={`/admin/bao-hanh/${t.id}`} className="font-semibold text-primary hover:underline">{t.code}</Link></Td>
              <Td>{t.warranty?.productName ?? "—"}<span className="block font-mono text-xs text-muted-foreground">{t.serial}</span></Td>
              <Td>{t.customerName}<span className="block text-xs text-muted-foreground">{t.customerPhone}</span></Td>
              <Td className="whitespace-nowrap">{formatDateTime(t.createdAt)}</Td>
              <Td>{t.expectedReturnAt ? formatDate(t.expectedReturnAt) : "—"}</Td>
              <Td>{t.isPaid ? <Pill tone="amber">Có phí</Pill> : <Pill tone="green">Bảo hành</Pill>}</Td>
              <Td><Pill tone={TONE[t.status]}>{WARRANTY_TICKET_LABELS[t.status]}</Pill></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/bao-hanh" searchParams={{ q, status }} /></div>
    </>
  );
}
