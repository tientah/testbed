import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS } from "@/lib/return-state";
import { requireAdminPage } from "@/server/auth/session";
import { listReturns } from "@/server/services/return.service";

export const metadata: Metadata = { title: "Đổi trả" };
const RETURN_TONE: Record<string, "blue" | "indigo" | "amber" | "green" | "red" | "gray"> = { REQUESTED: "amber", APPROVED: "blue", RECEIVED: "indigo", COMPLETED: "green", REJECTED: "red", CANCELLED: "gray" };

export default async function ReturnsPage({ searchParams }: PageProps<"/admin/doi-tra">) {
  const user = await requireAdminPage("/admin/doi-tra");
  if (!hasPermission(user.role, "return:manage") && !hasPermission(user.role, "return:receive")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listReturns({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Yêu cầu đổi trả" />
      <ListToolbar searchPlaceholder="Mã yêu cầu, mã đơn…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(RETURN_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]} />
      <Table>
        <thead><tr><Th>Mã</Th><Th>Đơn hàng</Th><Th>Khách</Th><Th>Loại</Th><Th>Lý do</Th><Th>Ngày gửi</Th><Th>Trạng thái</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={7} />}
          {data.items.map((r) => (
            <tr key={r.id}>
              <Td><Link href={`/admin/doi-tra/${r.id}`} className="font-semibold text-primary hover:underline">{r.code}</Link></Td>
              <Td>{r.order.code}</Td>
              <Td>{r.user?.name ?? r.order.email}</Td>
              <Td>{RETURN_TYPE_LABELS[r.type]}</Td>
              <Td className="max-w-56 truncate">{r.reason}</Td>
              <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
              <Td><Pill tone={RETURN_TONE[r.status]}>{RETURN_STATUS_LABELS[r.status]}</Pill></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/doi-tra" searchParams={{ q, status }} /></div>
    </>
  );
}
