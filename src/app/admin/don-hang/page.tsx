import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { ORDER_STATUS_TONES, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/admin-labels";
import { ORDER_STATUS, ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { requireAdminPage } from "@/server/auth/session";
import { listAdminOrders } from "@/server/services/admin/order.admin";

export const metadata: Metadata = { title: "Đơn hàng" };

const s = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/don-hang">) {
  const user = await requireAdminPage("/admin/don-hang");
  if (!hasPermission(user.role, "order:view")) return <NoPermission />;
  const sp = await searchParams;
  const q = { status: s(sp.status), paymentStatus: s(sp.paymentStatus), paymentMethod: s(sp.paymentMethod), q: s(sp.q), from: s(sp.from), to: s(sp.to) };
  const data = await listAdminOrders({ ...q, page: Number(sp.page) || 1 });
  const all = Object.values(data.counts).reduce((a, b) => a + (b ?? 0), 0);
  const tabHref = (status?: string) => {
    const p = new URLSearchParams(Object.entries({ ...q, status }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/don-hang${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Đơn hàng"
        actions={
          data.items.length > 0 && (
            <>
              <a className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted" target="_blank" href={`/in/hoa-don?type=delivery&codes=${data.items.map((o) => o.code).join(",")}`}>In phiếu giao (trang này)</a>
              <a className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted" target="_blank" href={`/in/hoa-don?codes=${data.items.map((o) => o.code).join(",")}`}>In hóa đơn (trang này)</a>
            </>
          )
        }
      />
      <nav className="mb-3 flex gap-1 overflow-x-auto rounded-xl border bg-background p-1" aria-label="Trạng thái">
        {[undefined, ...ORDER_STATUS.values].map((st) => (
          <Link
            key={st ?? "all"}
            href={tabHref(st)}
            aria-current={st === q.status ? "page" : undefined}
            className={cn("shrink-0 rounded-lg px-3 py-1.5 text-sm", st === q.status ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {st ? ORDER_STATUS_LABELS[st] : "Tất cả"} ({st ? (data.counts[st] ?? 0) : all})
          </Link>
        ))}
      </nav>
      <ListToolbar
        searchPlaceholder="Mã đơn, số điện thoại, email…"
        dateRange
        filters={[
          { key: "paymentStatus", label: "Thanh toán", options: Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
          { key: "paymentMethod", label: "Phương thức", options: Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label })) },
        ]}
      />
      <Table>
        <thead>
          <tr><Th>Mã đơn</Th><Th>Khách hàng</Th><Th>Ngày đặt</Th><Th className="text-right">SL</Th><Th className="text-right">Tổng tiền</Th><Th>Thanh toán</Th><Th>Trạng thái</Th></tr>
        </thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={7} text="Không có đơn hàng" />}
          {data.items.map((o) => (
            <tr key={o.id} className="hover:bg-muted/30">
              <Td><Link href={`/admin/don-hang/${o.code}`} className="font-semibold text-primary hover:underline">{o.code}</Link></Td>
              <Td>{o.customerName}<span className="block text-xs text-muted-foreground">{o.phone} · {o.province}</span></Td>
              <Td className="whitespace-nowrap">{formatDateTime(o.createdAt)}</Td>
              <Td className="text-right">{o.itemCount}</Td>
              <Td className="text-right font-medium">{formatVND(o.total)}</Td>
              <Td>
                {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                <span className="block"><Pill tone={o.paymentStatus === "PAID" ? "green" : "gray"}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Pill></span>
              </Td>
              <Td><Pill tone={ORDER_STATUS_TONES[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Pill></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/don-hang" searchParams={q} /></div>
    </>
  );
}
