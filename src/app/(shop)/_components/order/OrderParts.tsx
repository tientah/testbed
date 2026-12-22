import Link from "next/link";
import { Check, X } from "lucide-react";
import { ProductImage } from "@/components/common/ProductImage";
import { ORDER_STATUS_LABELS, type OrderStatus, type PaymentMethod, type PaymentStatus } from "@/lib/constants";
import { formatDateTime, formatVND } from "@/lib/format";
import { ORDER_MAIN_STEPS } from "@/lib/order-state";
import { cn } from "@/lib/utils";
import { formatAddress } from "@/lib/validators/address";
import type { OrderDetailView } from "@/server/services/order.service";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  COD: "Thanh toán khi nhận hàng (COD)",
  BANK_TRANSFER: "Chuyển khoản ngân hàng",
  VNPAY: "VNPay",
  MOMO: "Ví MoMo",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Chưa thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thanh toán thất bại",
  PARTIALLY_REFUNDED: "Đã hoàn một phần",
  REFUNDED: "Đã hoàn tiền",
};

const STATUS_STYLES: Record<OrderStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  SHIPPING: "bg-indigo-100 text-indigo-800",
  DELIVERY_FAILED: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-gray-200 text-gray-700",
  RETURNED: "bg-gray-200 text-gray-700",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_STYLES[status])}>{ORDER_STATUS_LABELS[status]}</span>;
}

/** Tiến trình đơn: các bước chính, hoặc nhánh hủy / giao thất bại */
export function OrderTimeline({ order }: { order: Pick<OrderDetailView, "status" | "history"> }) {
  const at = (s: OrderStatus) => order.history.findLast((h) => h.status === s)?.at;
  const off = order.status === "CANCELLED" || order.status === "RETURNED";
  const reachedIdx = Math.max(...order.history.map((h) => ORDER_MAIN_STEPS.indexOf(h.status)));
  const steps = off ? [...ORDER_MAIN_STEPS.slice(0, Math.max(1, reachedIdx + 1)), order.status] : ORDER_MAIN_STEPS;

  return (
    <ol className="flex flex-wrap gap-y-4">
      {steps.map((s, i) => {
        const done = off ? true : ORDER_MAIN_STEPS.indexOf(order.status) >= i || order.status === "DELIVERY_FAILED" && i <= 2;
        const bad = s === "CANCELLED" || s === "RETURNED";
        const time = at(s);
        return (
          <li key={s} className="flex min-w-28 flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1", i === 0 ? "invisible" : done ? "bg-primary" : "bg-muted")} />
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-full border-2",
                  bad ? "border-destructive bg-destructive text-white" : done ? "border-primary bg-primary text-primary-foreground" : "border-muted bg-background",
                )}
              >
                {bad ? <X className="size-4" /> : done ? <Check className="size-4" /> : <span className="text-xs">{i + 1}</span>}
              </span>
              <span className={cn("h-0.5 flex-1", i === steps.length - 1 ? "invisible" : done && !bad ? "bg-primary" : "bg-muted")} />
            </div>
            <span className={cn("mt-1.5 text-sm", done ? "font-medium" : "text-muted-foreground")}>{ORDER_STATUS_LABELS[s]}</span>
            {time && <span className="text-xs text-muted-foreground">{formatDateTime(time)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function OrderItems({ items }: { items: OrderDetailView["items"] }) {
  return (
    <ul className="divide-y">
      {items.map((it) => (
        <li key={it.id} className="flex gap-3 py-3 text-sm">
          <ProductImage src={it.imageUrl} alt={it.productName} sizes="64px" className="size-16 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{it.productName}</p>
            <p className="text-xs text-muted-foreground">
              {it.variantName} · SKU {it.sku} · Bảo hành {it.warrantyMonths} tháng
            </p>
            {it.serials.length > 0 && <p className="text-xs text-muted-foreground">IMEI/Serial: {it.serials.join(", ")}</p>}
            <p className="text-xs text-muted-foreground">
              {formatVND(it.unitPrice)} × {it.quantity}
            </p>
          </div>
          <span className="font-medium">{formatVND(it.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({ order }: { order: OrderDetailView }) {
  const row = "flex justify-between gap-4";
  return (
    <div className="space-y-1.5 text-sm">
      <div className={row}>
        <span className="text-muted-foreground">Tạm tính</span>
        <span>{formatVND(order.subtotal)}</span>
      </div>
      {order.comboDiscount + order.voucherDiscount > 0 && (
        <div className={row}>
          <span className="text-muted-foreground">Giảm giá</span>
          <span className="text-emerald-600">-{formatVND(order.comboDiscount + order.voucherDiscount)}</span>
        </div>
      )}
      <div className={row}>
        <span className="text-muted-foreground">Phí vận chuyển</span>
        <span>{order.shippingFee ? formatVND(order.shippingFee) : "Miễn phí"}</span>
      </div>
      <div className={cn(row, "border-t pt-2 text-base font-semibold")}>
        <span>Tổng cộng</span>
        <span className="text-sale">{formatVND(order.total)}</span>
      </div>
    </div>
  );
}

export function OrderInfo({ order }: { order: OrderDetailView }) {
  const a = order.shippingAddress;
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      <div>
        <dt className="mb-1 font-semibold">Người nhận</dt>
        <dd>
          {a.fullName} · {a.phone}
        </dd>
        <dd className="text-muted-foreground">{formatAddress(a)}</dd>
      </div>
      <div>
        <dt className="mb-1 font-semibold">Thanh toán & giao hàng</dt>
        <dd>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
        <dd className="text-muted-foreground">
          {PAYMENT_STATUS_LABELS[order.paymentStatus]} · {order.shippingMethod === "EXPRESS" ? "Giao nhanh" : "Giao tiêu chuẩn"}
        </dd>
        {order.trackingCode && (
          <dd className="text-muted-foreground">
            Vận đơn: {order.carrier} {order.trackingCode}
          </dd>
        )}
      </div>
      {order.customerNote && (
        <div>
          <dt className="mb-1 font-semibold">Ghi chú</dt>
          <dd className="text-muted-foreground">{order.customerNote}</dd>
        </div>
      )}
      {order.vatInvoice && (
        <div>
          <dt className="mb-1 font-semibold">Hóa đơn VAT</dt>
          <dd>{order.vatInvoice.companyName}</dd>
          <dd className="text-muted-foreground">
            MST {order.vatInvoice.taxCode} · {order.vatInvoice.address}
          </dd>
        </div>
      )}
      {order.cancelReason && (
        <div>
          <dt className="mb-1 font-semibold">Lý do hủy</dt>
          <dd className="text-muted-foreground">{order.cancelReason}</dd>
        </div>
      )}
    </dl>
  );
}

export function OrderLink({ code }: { code: string }) {
  return (
    <Link href={`/tai-khoan/don-hang/${code}`} className="font-semibold text-primary hover:underline">
      #{code}
    </Link>
  );
}
