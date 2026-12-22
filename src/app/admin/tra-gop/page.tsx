import type { Metadata } from "next";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { InstallmentRowActions } from "@/components/admin/content/InstallmentRowActions";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { INSTALLMENT_STATUS_LABELS } from "@/lib/validators/installment";
import { requireAdminPage } from "@/server/auth/session";
import { listInstallments } from "@/server/services/installment.service";

export const metadata: Metadata = { title: "Trả góp" };
const TONE: Record<string, "amber" | "blue" | "green" | "gray"> = { NEW: "amber", CONTACTED: "blue", APPROVED: "green", REJECTED: "gray" };

export default async function InstallmentAdminPage({ searchParams }: PageProps<"/admin/tra-gop">) {
  const user = await requireAdminPage("/admin/tra-gop");
  if (!hasPermission(user.role, "sales:manage")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listInstallments({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Yêu cầu trả góp" description="Gọi lại khách, khi đồng ý thì tạo đơn thay khách và ghi chú “Trả góp qua <công ty>”." />
      <ListToolbar searchPlaceholder="Tên, số điện thoại…" filters={[{ key: "status", label: "Trạng thái", options: Object.entries(INSTALLMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]} />
      <Table>
        <thead><tr><Th>Khách</Th><Th>Sản phẩm</Th><Th>Trả trước / kỳ hạn</Th><Th>Góp/tháng</Th><Th>Gửi lúc</Th><Th>Trạng thái</Th><Th>Xử lý</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={7} />}
          {data.items.map((r) => (
            <tr key={r.id}>
              <Td>{r.fullName}<span className="block text-xs text-muted-foreground">{r.phone}{r.idNumber ? ` · CCCD ${r.idNumber}` : ""}</span></Td>
              <Td>{r.variant.product.name} ({r.variant.name})<span className="block text-xs text-muted-foreground">{formatVND(r.price)}</span></Td>
              <Td>{formatVND(r.downPayment)} · {r.termMonths} tháng</Td>
              <Td>{formatVND(r.monthlyEstimate)}</Td>
              <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
              <Td><Pill tone={TONE[r.status]}>{INSTALLMENT_STATUS_LABELS[r.status]}</Pill>{r.handledBy && <span className="block text-xs text-muted-foreground">{r.handledBy.name}</span>}{r.note && <span className="block max-w-48 text-xs">{r.note}</span>}</Td>
              <Td><InstallmentRowActions id={r.id} status={r.status} note={r.note ?? ""} /></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/tra-gop" searchParams={{ q, status }} /></div>
    </>
  );
}
