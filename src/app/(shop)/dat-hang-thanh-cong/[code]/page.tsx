import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentPanel } from "@/components/shop/payment/PaymentPanel";
import { formatDateTime } from "@/lib/format";
import { paymentPanelData } from "@/server/services/payment.service";
import { getCurrentUser } from "@/server/auth/session";
import { getRecentOrderCodes } from "@/server/recent-orders";
import { getOrderForViewer } from "@/server/services/order.service";
import { OrderInfo, OrderItems, OrderTotals } from "../../_components/order/OrderParts";

export const metadata: Metadata = { title: "Đặt hàng thành công", robots: { index: false } };

export default function OrderSuccessPage({ params }: PageProps<"/dat-hang-thanh-cong/[code]">) {
  return (
    <div className="container-page max-w-3xl py-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/dat-hang-thanh-cong/[code]">, "params">) {
  const [{ code }, user, recentCodes] = await Promise.all([params, getCurrentUser(), getRecentOrderCodes()]);
  const order = await getOrderForViewer(code, { userId: user?.id, recentCodes });
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <CheckCircle2 className="size-14 text-emerald-500" aria-hidden />
        <h1 className="text-2xl font-bold">{order.status === "CANCELLED" ? "Đơn hàng đã hủy" : "Đặt hàng thành công!"}</h1>
        <p className="text-muted-foreground">
          Cảm ơn bạn đã mua sắm tại ShopNow. Mã đơn hàng của bạn là <strong className="text-foreground">{order.code}</strong>.
        </p>
        <p className="text-sm text-muted-foreground">
          Đặt lúc {formatDateTime(order.createdAt)} · Thông tin đơn hàng sẽ được gửi tới {order.email}
        </p>
      </div>

      <PaymentPanel d={await paymentPanelData(order)} />
      {order.paymentMethod === "COD" && order.status === "PENDING" && (
        <p className="text-center text-sm text-muted-foreground">Nhân viên ShopNow sẽ gọi điện xác nhận đơn trong giờ làm việc.</p>
      )}

      {!user && (
        <p className="text-center text-sm text-muted-foreground">
          Hãy lưu lại mã đơn <strong>{order.code}</strong> và số điện thoại đặt hàng để tra cứu sau này.
        </p>
      )}

      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <OrderInfo order={order} />
        <OrderItems items={order.items} />
        <OrderTotals order={order} />
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild variant="outline" size="lg">
          <Link href="/">Tiếp tục mua sắm</Link>
        </Button>
        {user && (
          <Button asChild size="lg">
            <Link href={`/tai-khoan/don-hang/${order.code}`}>Theo dõi đơn hàng</Link>
          </Button>
        )}
        {!user && (
          <Button asChild size="lg">
            <Link href={`/tra-cuu-don-hang?code=${order.code}`}>Theo dõi đơn hàng</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
