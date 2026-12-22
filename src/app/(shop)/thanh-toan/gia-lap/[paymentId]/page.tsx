import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SimulateButtons } from "@/components/shop/payment/PayButton";
import { formatVND } from "@/lib/format";
import { db } from "@/server/db";
import { allowPaymentSimulation } from "@/server/payments";

export const metadata: Metadata = { title: "Cổng thanh toán giả lập", robots: { index: false } };

/** Chỉ có khi dev và chưa cấu hình khóa VNPay/MoMo — thay cho trang của cổng thật */
export default function SimulatePage({ params }: PageProps<"/thanh-toan/gia-lap/[paymentId]">) {
  return (
    <div className="container-page max-w-lg py-12">
      <Suspense>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/thanh-toan/gia-lap/[paymentId]">, "params">) {
  const { paymentId } = await params;
  if (!allowPaymentSimulation()) notFound();
  const p = await db.payment.findUnique({ where: { id: paymentId }, include: { order: { select: { code: true } } } });
  if (!p) notFound();
  const back = `/dat-hang-thanh-cong/${p.order.code}?tu=cong-thanh-toan`;
  return (
    <div className="space-y-6 rounded-xl border-2 border-dashed border-amber-400 bg-card p-6 text-center">
      <p className="rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">MÔI TRƯỜNG PHÁT TRIỂN — chưa cấu hình khóa {p.method}</p>
      <h1 className="text-xl font-bold">Cổng thanh toán {p.method === "VNPAY" ? "VNPay" : "MoMo"} (giả lập)</h1>
      <p>Đơn <strong>{p.order.code}</strong> · Số tiền <strong>{formatVND(p.amount)}</strong></p>
      {p.status === "PENDING" ? (
        <SimulateButtons paymentId={p.id} returnTo={back} />
      ) : (
        <p>Giao dịch đã xử lý: <strong>{p.status}</strong>. <a className="text-primary underline" href={back}>Về đơn hàng</a></p>
      )}
      <p className="text-xs text-muted-foreground">Nút giả lập gọi cùng hàm xử lý như IPN thật (kiểm tra số tiền, idempotent).</p>
    </div>
  );
}
