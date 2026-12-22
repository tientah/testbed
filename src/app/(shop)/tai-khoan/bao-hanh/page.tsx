import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { formatDate } from "@/lib/format";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { requireUserPage } from "@/server/auth/session";
import { listMyWarranties } from "@/server/services/warranty.service";

export const metadata: Metadata = { title: "Bảo hành của tôi" };

export default function MyWarrantiesPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Bảo hành của tôi</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </section>
  );
}

async function List() {
  const user = await requireUserPage("/tai-khoan/bao-hanh");
  const rows = await listMyWarranties(user.id);
  if (!rows.length) return <EmptyState icon={ShieldCheck} title="Chưa có sản phẩm được bảo hành" description="Bảo hành được kích hoạt khi đơn hàng giao thành công." />;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm">
          <div>
            <p className="font-medium">{r.productName} <span className="text-muted-foreground">({r.variantName})</span></p>
            <p className="text-muted-foreground">
              {r.serial ? <>Serial <span className="font-mono">{r.serial}</span> · </> : null}
              Đơn <Link className="text-primary hover:underline" href={`/tai-khoan/don-hang/${r.orderCode}`}>{r.orderCode}</Link>
            </p>
            {r.latestTicket && <p>Phiếu {r.latestTicket.code}: {WARRANTY_TICKET_LABELS[r.latestTicket.status]}</p>}
          </div>
          <div className="text-right">
            <span className={r.status === "ACTIVE" ? "font-semibold text-emerald-600" : "text-muted-foreground"}>
              {r.status === "ACTIVE" ? "Còn bảo hành" : r.status === "VOID" ? "Đã vô hiệu" : "Hết hạn"}
            </span>
            <p className="text-xs text-muted-foreground">đến {formatDate(r.endDate)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
