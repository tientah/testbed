import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/ActionButton";
import { NoPermission, PageHeader, Panel, Pill, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { ORDER_STATUS_TONES } from "@/lib/admin-labels";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { formatDate, formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { formatAddress } from "@/lib/validators/address";
import { requireAdminPage } from "@/server/auth/session";
import { getCustomer } from "@/server/services/admin/customer.admin";

export const metadata: Metadata = { title: "Chi tiết khách hàng" };

export default async function CustomerPage({ params }: PageProps<"/admin/khach-hang/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/admin/khach-hang/${id}`);
  if (!hasPermission(user.role, "customer:manage")) return <NoPermission />;
  const c = await getCustomer(id).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const blocked = c.status === "BLOCKED";
  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2">{c.name} {blocked ? <Pill tone="red">Đã khóa</Pill> : <Pill tone="green">Hoạt động</Pill>}</span>}
        description={`${c.email} · ${c.phone ?? "chưa có SĐT"} · Đăng ký ${formatDate(c.createdAt)}`}
        back={{ href: "/admin/khach-hang", label: "Khách hàng" }}
        actions={
          blocked ? (
            <ActionButton url={`/api/admin/customers/${id}/unblock`} confirm="Mở khóa tài khoản này?" success="Đã mở khóa">Mở khóa</ActionButton>
          ) : (
            <ActionButton url={`/api/admin/customers/${id}/block`} variant="destructive" confirm="Khóa tài khoản? Khách sẽ bị đăng xuất và không đăng nhập được." success="Đã khóa tài khoản">Khóa tài khoản</ActionButton>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="Số đơn" value={c.orders.length} />
        <StatCard label="Tổng chi tiêu (đơn hoàn thành)" value={formatVND(c.totalSpent)} />
        <StatCard label="Email" value={c.emailVerifiedAt ? "Đã xác thực" : "Chưa xác thực"} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Panel title="Lịch sử đơn hàng">
          <Table>
            <thead><tr><Th>Mã</Th><Th>Ngày</Th><Th className="text-right">Tổng</Th><Th>Trạng thái</Th></tr></thead>
            <tbody>
              {c.orders.map((o) => (
                <tr key={o.code}>
                  <Td><Link href={`/admin/don-hang/${o.code}`} className="text-primary hover:underline">{o.code}</Link></Td>
                  <Td>{formatDateTime(o.createdAt)}</Td>
                  <Td className="text-right">{formatVND(o.total)}</Td>
                  <Td><Pill tone={ORDER_STATUS_TONES[o.status]}>{ORDER_STATUS_LABELS[o.status as OrderStatus]}</Pill></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
        <div className="space-y-4">
          <Panel title="Sổ địa chỉ">
            <ul className="space-y-2 text-sm">
              {c.addresses.map((a) => (
                <li key={a.id}>{a.fullName} · {a.phone} {a.isDefault && <Pill tone="blue">Mặc định</Pill>}<span className="block text-muted-foreground">{formatAddress(a)}</span></li>
              ))}
              {!c.addresses.length && <li className="text-muted-foreground">Chưa có địa chỉ</li>}
            </ul>
          </Panel>
          <Panel title="Đánh giá">
            <ul className="space-y-2 text-sm">
              {c.reviews.map((r) => (
                <li key={r.id}>{"★".repeat(r.rating)} <Link className="hover:text-primary" href={`/san-pham/${r.product.slug}`}>{r.product.name}</Link><span className="block text-xs text-muted-foreground">{r.content}</span></li>
              ))}
              {!c.reviews.length && <li className="text-muted-foreground">Chưa có đánh giá</li>}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
