import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { formatDate, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listCustomers } from "@/server/services/admin/customer.admin";

export const metadata: Metadata = { title: "Khách hàng" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/khach-hang">) {
  const user = await requireAdminPage("/admin/khach-hang");
  if (!hasPermission(user.role, "customer:manage")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const data = await listCustomers({ q, status, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Khách hàng" description={`${data.total} khách hàng`} />
      <ListToolbar searchPlaceholder="Tên, email, số điện thoại…" filters={[{ key: "status", label: "Trạng thái", options: [{ value: "ACTIVE", label: "Hoạt động" }, { value: "BLOCKED", label: "Đã khóa" }] }]} />
      <Table>
        <thead><tr><Th>Khách hàng</Th><Th>Điện thoại</Th><Th className="text-right">Số đơn</Th><Th className="text-right">Tổng chi tiêu</Th><Th>Ngày đăng ký</Th><Th>Trạng thái</Th></tr></thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={6} />}
          {data.items.map((c) => (
            <tr key={c.id} className="hover:bg-muted/30">
              <Td><Link href={`/admin/khach-hang/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link><span className="block text-xs text-muted-foreground">{c.email}</span></Td>
              <Td>{c.phone ?? "—"}</Td>
              <Td className="text-right">{c.orderCount}</Td>
              <Td className="text-right">{formatVND(c.totalSpent)}</Td>
              <Td>{formatDate(c.createdAt)}</Td>
              <Td>{c.status === "BLOCKED" ? <Pill tone="red">Đã khóa</Pill> : <Pill tone="green">Hoạt động</Pill>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/khach-hang" searchParams={{ q, status }} /></div>
    </>
  );
}
