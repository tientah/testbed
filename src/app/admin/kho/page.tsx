import type { Metadata } from "next";
import Link from "next/link";
import { ListToolbar } from "@/components/admin/ListToolbar";
import { EmptyRow, NoPermission, PageHeader, Pill, Table, Td, Th } from "@/components/admin/ui";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { listInventory } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Tồn kho" };

export default async function InventoryPage({ searchParams }: PageProps<"/admin/kho">) {
  const user = await requireAdminPage("/admin/kho");
  if (!hasPermission(user.role, "inventory:view")) return <NoPermission />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const filter = sp.filter === "low" || sp.filter === "out" ? sp.filter : undefined;
  const data = await listInventory({ q, filter, page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader
        title="Tồn kho"
        description="Có thể bán = Tồn thực tế − Đang giữ cho đơn chưa giao."
        actions={
          hasPermission(user.role, "inventory:manage") && (
            <>
              <Button asChild variant="outline"><Link href="/admin/phieu-nhap/moi?type=ADJUSTMENT">Điều chỉnh kho</Link></Button>
              <Button asChild><Link href="/admin/phieu-nhap/moi">Tạo phiếu nhập</Link></Button>
            </>
          )
        }
      />
      <ListToolbar searchPlaceholder="Tìm theo tên sản phẩm, SKU…" filters={[{ key: "filter", label: "Tình trạng", options: [{ value: "low", label: "Sắp hết (≤ ngưỡng)" }, { value: "out", label: "Hết hàng" }] }]} />
      <Table>
        <thead>
          <tr>
            <Th>SKU</Th>
            <Th>Sản phẩm</Th>
            <Th className="text-right">Tồn thực tế</Th>
            <Th className="text-right">Đang giữ</Th>
            <Th className="text-right">Có thể bán</Th>
            <Th className="text-right">Ngưỡng</Th>
            <Th>Serial trong kho</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {data.items.length === 0 && <EmptyRow colSpan={8} />}
          {data.items.map((v) => (
            <tr key={v.id} className={v.isActive ? "" : "opacity-50"}>
              <Td className="font-mono text-xs">{v.sku}</Td>
              <Td>
                <Link href={`/admin/san-pham/${v.productId}`} className="hover:text-primary">{v.productName}</Link>
                <span className="block text-xs text-muted-foreground">{v.name}{!v.isActive && " · đã tắt"}</span>
              </Td>
              <Td className="text-right">{v.stock}</Td>
              <Td className="text-right">{v.reserved}</Td>
              <Td className="text-right">
                {v.level === "out" ? <Pill tone="red">{v.available}</Pill> : v.level === "low" ? <Pill tone="amber">{v.available}</Pill> : v.available}
              </Td>
              <Td className="text-right">{v.threshold}</Td>
              <Td>{v.trackSerial ? <span className={v.serialsInStock !== v.stock ? "text-destructive" : ""}>{v.serialsInStock}</span> : "—"}</Td>
              <Td className="text-right"><Link href={`/admin/kho/${v.id}`} className="text-primary hover:underline">Lịch sử</Link></Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-4"><Pagination page={data.page} totalPages={data.totalPages} basePath="/admin/kho" searchParams={{ q, filter }} /></div>
    </>
  );
}
