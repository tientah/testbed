import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/ActionButton";
import { NoPermission, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { preorderQueue } from "@/server/services/admin/promotion.admin";

export const metadata: Metadata = { title: "Đơn đặt trước" };

export default async function PreorderPage() {
  const user = await requireAdminPage("/admin/dat-truoc");
  if (!hasPermission(user.role, "order:view")) return <NoPermission />;
  const canManage = hasPermission(user.role, "order:manage");
  const groups = await preorderQueue();
  return (
    <>
      <PageHeader title="Đơn đặt trước chờ hàng" description="Hàng về: tạo phiếu nhập kho, rồi bấm “Phân bổ hàng”. Hệ thống giữ hàng cho đơn đã cọc theo thứ tự đặt và chuyển sang Đã xác nhận." />
      {groups.length === 0 && <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Không có đơn đặt trước nào đang chờ</p>}
      <div className="space-y-4">
        {groups.map((g) => (
          <Panel
            key={g.variantId}
            title={<>{g.label} <span className="font-normal text-muted-foreground">· {g.sku}</span></>}
            actions={canManage && g.paidQty > 0 && <ActionButton url="/api/admin/preorders/allocate" body={{ variantId: g.variantId }} variant="default" confirm="Phân bổ hàng cho các đơn đã cọc?" success="Đã phân bổ">Phân bổ hàng</ActionButton>}
          >
            <p className="mb-2 text-sm">Có thể bán: <strong>{g.available}</strong> · Đã cọc chờ hàng: <strong>{g.paidQty}</strong> · Chưa cọc: {g.unpaidQty}</p>
            <ul className="text-sm">
              {g.orders.map((o) => (
                <li key={o.code} className="flex gap-3 py-0.5">
                  <Link href={`/admin/don-hang/${o.code}`} className="font-medium text-primary hover:underline">{o.code}</Link>
                  <span>× {o.quantity}</span>
                  <span className="text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                  {o.paid ? <Pill tone="green">Đã cọc</Pill> : <Pill tone="amber">Chưa cọc</Pill>}
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}
