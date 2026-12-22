import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Package } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { ORDER_STATUS, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { formatDateTime, formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireUserPage } from "@/server/auth/session";
import { listMyOrders } from "@/server/services/order.service";
import { OrderStatusBadge } from "../../_components/order/OrderParts";

export const metadata: Metadata = { title: "Đơn hàng của tôi" };

const TABS: (OrderStatus | null)[] = [null, "PENDING", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"];

export default function MyOrdersPage({ searchParams }: PageProps<"/tai-khoan/don-hang">) {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Đơn hàng của tôi</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Orders({ searchParams }: Pick<PageProps<"/tai-khoan/don-hang">, "searchParams">) {
  const [user, sp] = await Promise.all([requireUserPage("/tai-khoan/don-hang"), searchParams]);
  const rawStatus = typeof sp.status === "string" ? sp.status : undefined;
  const status = ORDER_STATUS.schema.safeParse(rawStatus).success ? (rawStatus as OrderStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await listMyOrders(user.id, { status, page });
  const all = Object.values(data.counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <>
      <nav aria-label="Lọc theo trạng thái" className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1">
        {TABS.map((s) => {
          const active = (s ?? undefined) === status;
          const count = s ? (data.counts[s] ?? 0) : all;
          return (
            <Link
              key={s ?? "all"}
              href={s ? `/tai-khoan/don-hang?status=${s}` : "/tai-khoan/don-hang"}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-lg px-3 py-2 text-sm",
                active ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {s ? ORDER_STATUS_LABELS[s] : "Tất cả"} ({count})
            </Link>
          );
        })}
      </nav>

      {data.items.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Chưa có đơn hàng nào"
          action={
            <Button asChild>
              <Link href="/">Mua sắm ngay</Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((o) => (
            <li key={o.code} className="rounded-xl border bg-card">
              <Link href={`/tai-khoan/don-hang/${o.code}`} className="block space-y-3 p-4 hover:bg-muted/40">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="font-semibold">#{o.code}</span>
                    <span className="ml-2 text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                  </span>
                  <OrderStatusBadge status={o.status} />
                </div>
                <ul className="space-y-2">
                  {o.preview.map((it, i) => (
                    <li key={i} className="flex items-center gap-3 text-sm">
                      <ProductImage src={it.imageUrl} alt="" sizes="48px" className="size-12 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1">{it.productName}</span>
                        <span className="text-xs text-muted-foreground">
                          {it.variantName} · x{it.quantity}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="flex justify-between border-t pt-2 text-sm">
                  <span className="text-muted-foreground">{o.itemCount} sản phẩm</span>
                  <span>
                    Tổng tiền: <span className="font-semibold text-sale">{formatVND(o.total)}</span>
                  </span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={data.page} totalPages={data.totalPages} basePath="/tai-khoan/don-hang" searchParams={{ status }} />
    </>
  );
}
