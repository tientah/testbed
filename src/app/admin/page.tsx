import type { Metadata } from "next";
import Link from "next/link";
import { ADMIN_NAV } from "@/components/admin/admin-nav";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { PageHeader, Panel, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { formatVND } from "@/lib/format";
import { hasAnyPermission, hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getAlerts, getDashboardSummary, getRevenueSeries, getTopCustomers, getTopProducts, vnDate } from "@/server/services/admin/dashboard.service";

export const metadata: Metadata = { title: "Dashboard" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function Change({ v }: { v: number | null }) {
  if (v === null) return <span className="text-emerald-600">mới phát sinh so với hôm qua</span>;
  if (v === 0) return <span className="text-muted-foreground">không đổi so với hôm qua</span>;
  return <span className={v > 0 ? "text-emerald-600" : "text-destructive"}>{v > 0 ? "▲" : "▼"} {Math.abs(v)}% so với hôm qua</span>;
}

export default async function AdminHomePage({ searchParams }: PageProps<"/admin">) {
  const user = await requireAdminPage();

  if (!hasPermission(user.role, "dashboard:view")) {
    const items = ADMIN_NAV.flatMap((g) => g.items).filter((i) => hasAnyPermission(user.role, i.anyOf));
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Xin chào, {user.name}</h1>
        <p className="text-muted-foreground">Chọn chức năng để bắt đầu làm việc:</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="block rounded-xl border bg-background p-4 font-medium hover:border-primary hover:text-primary">{i.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const sp = await searchParams;
  const now = new Date();
  const to = typeof sp.to === "string" && DATE.test(sp.to) ? sp.to : vnDate(now);
  const defFrom = vnDate(new Date(new Date(`${to}T00:00:00+07:00`).getTime() - 29 * 86_400_000));
  let from = typeof sp.from === "string" && DATE.test(sp.from) && sp.from <= to ? sp.from : defFrom;
  // Giới hạn 2 năm để tránh truy vấn quá lớn
  if (new Date(to).getTime() - new Date(from).getTime() > 731 * 86_400_000) from = defFrom;
  const groupBy = sp.groupBy === "week" || sp.groupBy === "month" ? sp.groupBy : "day";

  const [summary, series, topProducts, topCustomers, alerts] = await Promise.all([
    getDashboardSummary(now),
    getRevenueSeries(from, to, groupBy),
    getTopProducts(from, to),
    getTopCustomers(from, to),
    getAlerts(),
  ]);

  const alertLinks = [
    { n: summary.pendingOrders, label: "đơn chờ xử lý", href: "/admin/don-hang?status=PENDING" },
    { n: alerts.counts.returns, label: "yêu cầu đổi trả mới", href: "/admin/doi-tra" },
    { n: alerts.counts.reviews, label: "đánh giá chờ duyệt", href: "/admin/danh-gia" },
    { n: alerts.counts.questions, label: "câu hỏi chưa trả lời", href: "/admin/hoi-dap" },
    { n: alerts.counts.warranty, label: "phiếu bảo hành mới nhận", href: "/admin/bao-hanh" },
    { n: alerts.counts.installments, label: "yêu cầu trả góp mới", href: "/admin/tra-gop" },
    { n: alerts.counts.contacts, label: "liên hệ mới", href: "/admin/lien-he" },
  ].filter((a) => a.n > 0);

  return (
    <>
      <PageHeader title="Dashboard" description={`Xin chào, ${user.name}`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Doanh thu hôm nay" value={formatVND(summary.revenueToday.value)} hint={<Change v={summary.revenueToday.change} />} />
        <StatCard label="Đơn mới hôm nay" value={summary.ordersToday.value} hint={<Change v={summary.ordersToday.change} />} />
        <StatCard label="Đơn chờ xử lý" value={summary.pendingOrders} tone={summary.pendingOrders ? "warn" : undefined} hint={<Link className="text-primary hover:underline" href="/admin/don-hang?status=PENDING">Xem đơn chờ xác nhận</Link>} />
        <StatCard label="Khách hàng mới hôm nay" value={summary.newCustomers.value} hint={<Change v={summary.newCustomers.change} />} />
      </div>

      {alertLinks.length > 0 && (
        <Panel title="Việc cần làm" className="mb-4">
          <ul className="flex flex-wrap gap-2 text-sm">
            {alertLinks.map((a) => (
              <li key={a.href}><Link href={a.href} className="inline-block rounded-full border border-amber-300 bg-amber-50 px-3 py-1 hover:bg-amber-100"><strong>{a.n}</strong> {a.label}</Link></li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Doanh thu" className="mb-4">
        <ListToolbar dateRange filters={[{ key: "groupBy", label: "Theo ngày", options: [{ value: "week", label: "Theo tuần" }, { value: "month", label: "Theo tháng" }] }]} />
        <p className="mb-2 text-xs text-muted-foreground">Từ {from} đến {to}. Doanh thu tính theo đơn đã giao thành công, trừ tiền hoàn.</p>
        <RevenueChart data={series} />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Top sản phẩm bán chạy">
          <Table>
            <thead><tr><Th>Sản phẩm</Th><Th className="text-right">SL</Th><Th className="text-right">Doanh thu</Th></tr></thead>
            <tbody>
              {topProducts.length === 0 && <tr><Td colSpan={3} className="text-center text-muted-foreground">Chưa có dữ liệu</Td></tr>}
              {topProducts.map((p) => (
                <tr key={`${p.productId}-${p.name}`}>
                  <Td>{p.productId ? <Link className="hover:text-primary" href={`/admin/san-pham/${p.productId}`}>{p.name}</Link> : p.name}</Td>
                  <Td className="text-right">{p.quantity}</Td>
                  <Td className="text-right whitespace-nowrap">{formatVND(p.revenue)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
        <Panel title="Top khách hàng">
          <Table>
            <thead><tr><Th>Khách hàng</Th><Th className="text-right">Đơn</Th><Th className="text-right">Chi tiêu</Th></tr></thead>
            <tbody>
              {topCustomers.length === 0 && <tr><Td colSpan={3} className="text-center text-muted-foreground">Chưa có dữ liệu</Td></tr>}
              {topCustomers.map((c) => (
                <tr key={c.id}>
                  <Td>{hasPermission(user.role, "customer:manage") ? <Link className="hover:text-primary" href={`/admin/khach-hang/${c.id}`}>{c.name}</Link> : c.name}</Td>
                  <Td className="text-right">{c.orders}</Td>
                  <Td className="text-right whitespace-nowrap">{formatVND(c.spent)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
        <Panel title="Sắp hết hàng" actions={<Link href="/admin/kho?filter=low" className="text-sm text-primary hover:underline">Xem tất cả</Link>}>
          <Table>
            <thead><tr><Th>SKU</Th><Th className="text-right">Còn bán được</Th></tr></thead>
            <tbody>
              {alerts.lowStock.length === 0 && <tr><Td colSpan={2} className="text-center text-muted-foreground">Không có</Td></tr>}
              {alerts.lowStock.map((v) => (
                <tr key={v.id}>
                  <Td><Link className="hover:text-primary" href={`/admin/kho/${v.id}`}>{v.productName}</Link><span className="block text-xs text-muted-foreground">{v.name} · {v.sku}</span></Td>
                  <Td className={v.available <= 0 ? "text-right font-semibold text-destructive" : "text-right"}>{v.available}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      </div>
    </>
  );
}
