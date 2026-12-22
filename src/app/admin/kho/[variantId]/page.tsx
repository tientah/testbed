import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyRow, NoPermission, PageHeader, Pill, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { MOVEMENT_LABELS, SERIAL_STATUS_LABELS } from "@/lib/admin-labels";
import { AppError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { getVariantMovements } from "@/server/services/admin/inventory.admin";

export const metadata: Metadata = { title: "Lịch sử kho" };

export default async function MovementsPage({ params }: PageProps<"/admin/kho/[variantId]">) {
  const { variantId } = await params;
  const user = await requireAdminPage(`/admin/kho/${variantId}`);
  if (!hasPermission(user.role, "inventory:view")) return <NoPermission />;
  const data = await getVariantMovements(variantId).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const v = data.variant;
  return (
    <>
      <PageHeader title={`${v.productName} — ${v.name}`} description={`SKU ${v.sku}`} back={{ href: "/admin/kho", label: "Tồn kho" }} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Tồn thực tế" value={v.stock} />
        <StatCard label="Đang giữ" value={v.reserved} />
        <StatCard label="Có thể bán" value={v.stock - v.reserved} />
        {v.trackSerial &&
          Object.entries(data.serialCounts).map(([s, n]) => <StatCard key={s} label={`Serial: ${SERIAL_STATUS_LABELS[s] ?? s}`} value={n} />)}
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Thời gian</Th>
            <Th>Loại</Th>
            <Th className="text-right">Số lượng</Th>
            <Th className="text-right">Tồn sau</Th>
            <Th>Chứng từ</Th>
            <Th>Người thao tác</Th>
          </tr>
        </thead>
        <tbody>
          {data.movements.length === 0 && <EmptyRow colSpan={6} text="Chưa có biến động kho" />}
          {data.movements.map((m) => (
            <tr key={m.id}>
              <Td className="whitespace-nowrap">{formatDateTime(m.createdAt)}</Td>
              <Td><Pill tone={m.quantity > 0 ? "green" : "red"}>{MOVEMENT_LABELS[m.type] ?? m.type}</Pill></Td>
              <Td className="text-right font-medium">{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</Td>
              <Td className="text-right">{m.stockAfter}</Td>
              <Td>
                {m.refType === "RECEIPT" && m.refId ? (
                  <Link className="text-primary hover:underline" href={`/admin/phieu-nhap/${m.refId}`}>{m.refCode}</Link>
                ) : m.refType === "ORDER" && m.refCode ? (
                  <Link className="text-primary hover:underline" href={`/admin/don-hang/${m.refCode}`}>{m.refCode}</Link>
                ) : m.refType === "INITIAL" ? "Tồn ban đầu" : "—"}
              </Td>
              <Td>{m.actor}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
