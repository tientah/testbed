import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { CancelOrderButton, ReorderButton } from "@/components/account/OrderActions";
import { AppError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { requireUserPage } from "@/server/auth/session";
import { getMyOrder } from "@/server/services/order.service";
import { reviewStateForOrder } from "@/server/services/review.service";
import { ReviewButton } from "@/components/shop/interaction/ReviewDialog";
import { Button } from "@/components/ui/button";
import { paymentPanelData } from "@/server/services/payment.service";
import { PaymentPanel } from "@/components/shop/payment/PaymentPanel";
import { OrderInfo, OrderItems, OrderStatusBadge, OrderTimeline, OrderTotals } from "../../../_components/order/OrderParts";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default function OrderDetailPage({ params }: PageProps<"/tai-khoan/don-hang/[code]">) {
  return (
    <section className="space-y-4">
      <Link href="/tai-khoan/don-hang" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ChevronLeft className="size-4" /> Đơn hàng của tôi
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Detail params={params} />
      </Suspense>
    </section>
  );
}

async function Detail({ params }: Pick<PageProps<"/tai-khoan/don-hang/[code]">, "params">) {
  const { code } = await params;
  const user = await requireUserPage(`/tai-khoan/don-hang/${code}`);
  const order = await getMyOrder(user.id, code).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Đơn hàng #{order.code}</h1>
          <p className="text-sm text-muted-foreground">Đặt lúc {formatDateTime(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <PaymentPanel d={await paymentPanelData(order)} />

      <div className="rounded-xl border bg-card p-4 sm:p-6">
        <OrderTimeline order={order} />
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <OrderInfo order={order} />
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <OrderItems items={order.items} />
        <OrderTotals order={order} />
      </div>

      {order.status === "COMPLETED" && <ReviewList userId={user.id} order={order} />}

      <div className="flex flex-wrap justify-end gap-2">
        {order.status === "COMPLETED" && order.type !== "EXCHANGE" && (
          <Button asChild variant="outline"><Link href={`/tai-khoan/doi-tra/moi?order=${order.code}`}>Yêu cầu đổi trả</Link></Button>
        )}
        {order.canCancel && <CancelOrderButton code={order.code} />}
        <ReorderButton code={order.code} variant={order.canCancel ? "outline" : "default"} />
      </div>
    </div>
  );
}

async function ReviewList({ userId, order }: { userId: string; order: Awaited<ReturnType<typeof getMyOrder>> }) {
  const state = await reviewStateForOrder(userId, order.code);
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4 sm:p-6">
      <h2 className="font-semibold">Đánh giá sản phẩm</h2>
      <ul className="divide-y text-sm">
        {order.items.map((it) => {
          const r = state[it.id];
          return (
            <li key={it.id} className="flex items-center justify-between gap-3 py-2">
              <span>{it.productName} <span className="text-muted-foreground">({it.variantName})</span></span>
              {r ? <span className="text-muted-foreground">Đã đánh giá {r.rating}★{r.status === "PENDING" ? " · chờ duyệt" : ""}</span> : <ReviewButton orderItemId={it.id} productName={it.productName} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
