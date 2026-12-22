import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RotateCcw } from "lucide-react";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState } from "@/components/common/EmptyState";
import { formatDateTime, formatVND } from "@/lib/format";
import { RETURN_STATUS_LABELS, RETURN_TYPE_LABELS } from "@/lib/return-state";
import { requireUserPage } from "@/server/auth/session";
import { listMyReturns } from "@/server/services/return.service";

export const metadata: Metadata = { title: "Đổi trả" };

export default function MyReturnsPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Yêu cầu đổi trả</h1>
      <p className="text-sm text-muted-foreground">Để tạo yêu cầu mới, mở đơn hàng đã giao thành công và chọn &quot;Yêu cầu đổi trả&quot;.</p>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </section>
  );
}

async function List() {
  const user = await requireUserPage("/tai-khoan/doi-tra");
  const rows = await listMyReturns(user.id);
  if (!rows.length) return <EmptyState icon={RotateCcw} title="Chưa có yêu cầu đổi trả" />;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="space-y-2 rounded-xl border bg-card p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p><strong>{r.code}</strong> · {RETURN_TYPE_LABELS[r.type]} · đơn <Link className="text-primary hover:underline" href={`/tai-khoan/don-hang/${r.order.code}`}>{r.order.code}</Link></p>
            <span className="font-medium">{RETURN_STATUS_LABELS[r.status]}</span>
          </div>
          <ul className="text-muted-foreground">
            {r.items.map((i) => <li key={i.id}>• {i.orderItem.productName} ({i.orderItem.variantName}) × {i.quantity}</li>)}
          </ul>
          <p className="text-xs text-muted-foreground">Gửi lúc {formatDateTime(r.createdAt)} · Lý do: {r.reason}</p>
          {r.rejectReason && <p className="text-destructive">Lý do từ chối: {r.rejectReason}</p>}
          {r.refunds.length > 0 && <p>Đã hoàn: <strong>{formatVND(r.refunds.reduce((s, x) => s + x.amount, 0))}</strong></p>}
          {r.status === "REQUESTED" && <ActionButton url={`/api/me/returns/${r.code}/cancel`} confirm="Hủy yêu cầu đổi trả này?" success="Đã hủy yêu cầu">Hủy yêu cầu</ActionButton>}
        </li>
      ))}
    </ul>
  );
}
