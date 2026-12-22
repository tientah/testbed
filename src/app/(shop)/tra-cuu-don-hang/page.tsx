import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderLookupForm } from "@/components/shop/lookup/LookupForms";
import { PaymentPanel } from "@/components/shop/payment/PaymentPanel";
import { formatDateTime } from "@/lib/format";
import { getCurrentUser } from "@/server/auth/session";
import { getRecentOrderCodes } from "@/server/recent-orders";
import { getOrderForViewer } from "@/server/services/order.service";
import { paymentPanelData } from "@/server/services/payment.service";
import { OrderInfo, OrderItems, OrderStatusBadge, OrderTimeline, OrderTotals } from "../_components/order/OrderParts";

export const metadata: Metadata = { title: "Tra cứu đơn hàng", description: "Tra cứu tình trạng đơn hàng ShopNow bằng mã đơn và số điện thoại." };

export default function OrderLookupPage({ searchParams }: PageProps<"/tra-cuu-don-hang">) {
  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <h1 className="text-2xl font-bold">Tra cứu đơn hàng</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/tra-cuu-don-hang">, "searchParams">) {
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code.toUpperCase() : "";
  const [user, recentCodes] = await Promise.all([getCurrentUser(), getRecentOrderCodes()]);
  const order = code ? await getOrderForViewer(code, { userId: user?.id, recentCodes }) : null;

  if (!order) {
    return (
      <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">Nhập mã đơn (trong email xác nhận) và số điện thoại nhận hàng.</p>
        <OrderLookupForm initialCode={code} />
      </section>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Đơn hàng #{order.code}</h2>
          <p className="text-sm text-muted-foreground">Đặt lúc {formatDateTime(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <PaymentPanel d={await paymentPanelData(order)} />
      <div className="rounded-xl border bg-card p-4 sm:p-6"><OrderTimeline order={order} /></div>
      <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"><OrderInfo order={order} /></div>
      <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <OrderItems items={order.items} />
        <OrderTotals order={order} />
      </div>
      <p className="text-sm text-muted-foreground">Cần hủy đơn hoặc đổi trả? Vui lòng gọi hotline hoặc đăng nhập tài khoản đã đặt đơn.</p>
    </div>
  );
}
