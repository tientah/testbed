import type { Metadata } from "next";
import { Download } from "lucide-react";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { NoPermission, PageHeader, Panel, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PAYMENT_METHOD_LABELS } from "@/lib/admin-labels";
import { formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getRevenueSeries, getTopProducts, vnDate } from "@/server/services/admin/dashboard.service";
import { inventoryValue, salesReport } from "@/server/services/admin/report.admin";

export const metadata: Metadata = { title: "Báo cáo" };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function Breakdown({ title, rows, total }: { title: string; rows: { name: string; value: number }[]; total: number }) {
  return (
    <Panel title={title}>
      <ul className="space-y-2 text-sm">
        {rows.length === 0 && <li className="text-muted-foreground">Không có dữ liệu</li>}
        {rows.map((r) => (
          <li key={r.name}>
            <div className="flex justify-between"><span>{r.name}</span><span className="font-medium">{formatVND(r.value)}</span></div>
            <div className="h-1.5 rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${total ? Math.max(1, (r.value / total) * 100) : 0}%` }} /></div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default async function ReportPage({ searchParams }: PageProps<"/admin/bao-cao">) {
  const user = await requireAdminPage("/admin/bao-cao");
  if (!hasPermission(user.role, "report:view")) return <NoPermission />;
  const sp = await searchParams;
  const to = typeof sp.to === "string" && DATE.test(sp.to) ? sp.to : vnDate(new Date());
  let from = typeof sp.from === "string" && DATE.test(sp.from) && sp.from <= to ? sp.from : `${to.slice(0, 8)}01`;
  if (new Date(to).getTime() - new Date(from).getTime() > 731 * 86_400_000) from = `${to.slice(0, 8)}01`;
  const groupBy = sp.groupBy === "week" || sp.groupBy === "month" ? sp.groupBy : "day";
  const canMoney = hasPermission(user.role, "report:revenue");

  const [r, series, top, inv] = await Promise.all([salesReport(from, to), getRevenueSeries(from, to, groupBy), getTopProducts(from, to, 20), inventoryValue()]);
  const lineTotal = r.byCategory.reduce((s, x) => s + x.value, 0);

  return (
    <>
      <PageHeader
        title="Báo cáo kinh doanh"
        description={`Từ ${from.split("-").reverse().join("/")} đến ${to.split("-").reverse().join("/")} · doanh thu ghi nhận khi đơn giao thành công`}
        actions={
          <>
            <Button asChild variant="outline"><a href={`/api/admin/reports/export?type=orders&from=${from}&to=${to}`}><Download /> Xuất đơn hàng (CSV)</a></Button>
            <Button asChild variant="outline"><a href="/api/admin/reports/export?type=inventory"><Download /> Xuất tồn kho (CSV)</a></Button>
          </>
        }
      />
      <ListToolbar dateRange filters={[{ key: "groupBy", label: "Nhóm theo", options: [{ value: "day", label: "Ngày" }, { value: "week", label: "Tuần" }, { value: "month", label: "Tháng" }] }]} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Doanh thu thuần" value={canMoney ? formatVND(r.netRevenue) : "—"} hint={canMoney ? `Gộp ${formatVND(r.revenue)} − hoàn ${formatVND(r.refunded)}` : undefined} />
        <StatCard label="Lợi nhuận gộp (ước tính)" value={canMoney ? formatVND(r.grossProfit) : "—"} hint="Theo giá vốn hiện tại, đã trừ phí ship" />
        <StatCard label="Đơn hoàn thành" value={r.completedOrders} hint={`Giá trị TB ${formatVND(r.avgOrderValue)}`} />
        <StatCard label="Tỉ lệ hủy" value={`${(r.cancelRate * 100).toFixed(1)}%`} hint={`${r.createdOrders} đơn tạo trong kỳ`} tone={r.cancelRate > 0.2 ? "warn" : undefined} />
      </div>
      <Panel title="Doanh thu theo thời gian" className="mb-4"><RevenueChart data={series} /></Panel>
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Breakdown title="Theo danh mục" rows={r.byCategory} total={lineTotal} />
        <Breakdown title="Theo thương hiệu" rows={r.byBrand.slice(0, 10)} total={lineTotal} />
        <Panel title="Theo phương thức thanh toán">
          <Table>
            <thead><tr><Th>Phương thức</Th><Th className="text-right">Đơn</Th><Th className="text-right">Doanh thu</Th></tr></thead>
            <tbody>{r.byPayment.map((p) => <tr key={p.method}><Td>{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Td><Td className="text-right">{p.orders}</Td><Td className="text-right">{formatVND(p.revenue)}</Td></tr>)}</tbody>
          </Table>
          <p className="mt-3 text-sm text-muted-foreground">Giá trị tồn kho (giá vốn): <strong className="text-foreground">{formatVND(inv.value)}</strong> · {inv.units} sản phẩm</p>
        </Panel>
      </div>
      <Panel title="Sản phẩm bán chạy">
        <Table>
          <thead><tr><Th>#</Th><Th>Sản phẩm</Th><Th className="text-right">Số lượng</Th><Th className="text-right">Doanh thu</Th></tr></thead>
          <tbody>{top.map((t, i) => <tr key={t.productId}><Td>{i + 1}</Td><Td>{t.name}</Td><Td className="text-right">{t.quantity}</Td><Td className="text-right">{formatVND(t.revenue)}</Td></tr>)}</tbody>
        </Table>
      </Panel>
    </>
  );
}
