import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/ActionButton";
import { InternalNote, OrderActions } from "@/components/admin/order/OrderActions";
import { NoPermission, PageHeader, Panel, Pill } from "@/components/admin/ui";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { ORDER_STATUS_TONES, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/admin-labels";
import { ORDER_STATUS_LABELS, type AdminRole, type OrderStatus } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { formatAddress } from "@/lib/validators/address";
import { requireAdminPage } from "@/server/auth/session";
import { getAdminOrder } from "@/server/services/admin/order.admin";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default async function AdminOrderPage({ params }: PageProps<"/admin/don-hang/[code]">) {
  const { code } = await params;
  const user = await requireAdminPage(`/admin/don-hang/${code}`);
  if (!hasPermission(user.role, "order:view")) return <NoPermission />;
  const o = await getAdminOrder(code, { type: "STAFF", role: user.role as AdminRole }).catch((e) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const a = o.shippingAddress;
  const row = "flex justify-between gap-4";
  const canConfirmPayment = hasPermission(user.role, "order:manage") && o.paymentStatus !== "PAID" && o.paymentMethod !== "COD" && o.status !== "CANCELLED";

  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2">Đơn {o.code} <Pill tone={ORDER_STATUS_TONES[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Pill></span>}
        description={`Đặt lúc ${formatDateTime(o.createdAt)}`}
        back={{ href: "/admin/don-hang", label: "Đơn hàng" }}
        actions={
          <>
            <Button asChild variant="outline" size="sm"><Link href={`/in/hoa-don?codes=${o.code}`} target="_blank">In hóa đơn</Link></Button>
            <Button asChild variant="outline" size="sm"><Link href={`/in/hoa-don?codes=${o.code}&type=delivery`} target="_blank">In phiếu giao</Link></Button>
            {canConfirmPayment && <ActionButton url={`/api/admin/orders/${o.id}/confirm-payment`} confirm="Xác nhận đã nhận đủ tiền cho đơn này?" success="Đã xác nhận thanh toán">Xác nhận đã nhận tiền</ActionButton>}
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Panel title="Xử lý đơn">
            {o.nextStatuses.length ? (
              <OrderActions
                orderId={o.id}
                status={o.status}
                next={o.nextStatuses as OrderStatus[]}
                carrier={o.carrier}
                trackingCode={o.trackingCode}
                items={o.items.map((i) => ({ id: i.id, productName: i.productName, variantName: i.variantName, quantity: i.quantity, trackSerial: i.trackSerial, variantId: i.variantId, serials: [] }))}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Đơn ở trạng thái cuối hoặc bạn không có quyền chuyển tiếp.</p>
            )}
            {o.trackingCode && <p className="mt-3 text-sm">Vận đơn: <strong>{o.carrier}</strong> · {o.trackingCode}</p>}
          </Panel>

          <Panel title={`Sản phẩm (${o.items.length})`}>
            <ul className="divide-y">
              {o.items.map((it) => (
                <li key={it.id} className="flex gap-3 py-3 text-sm">
                  <ProductImage src={it.imageUrl} alt="" sizes="56px" className="size-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {it.productId ? <Link href={`/admin/san-pham/${it.productId}`} className="hover:text-primary">{it.productName}</Link> : it.productName}
                    </p>
                    <p className="text-xs text-muted-foreground">{it.variantName} · SKU {it.sku} · BH {it.warrantyMonths} tháng{it.trackSerial && " · quản lý serial"}</p>
                    {it.serials.length > 0 && <p className="font-mono text-xs">IMEI/Serial: {it.serials.map((s) => s.serial).join(", ")}</p>}
                  </div>
                  <span className="text-right whitespace-nowrap">
                    {formatVND(it.unitPrice)} × {it.quantity}
                    <span className="block font-semibold">{formatVND(it.lineTotal)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 space-y-1 border-t pt-3 text-sm">
              <div className={row}><span className="text-muted-foreground">Tạm tính</span><span>{formatVND(o.subtotal)}</span></div>
              {o.voucherDiscount > 0 && <div className={row}><span className="text-muted-foreground">Voucher {o.voucherCode}</span><span>-{formatVND(o.voucherDiscount)}</span></div>}
              {o.comboDiscount > 0 && <div className={row}><span className="text-muted-foreground">Giảm combo</span><span>-{formatVND(o.comboDiscount)}</span></div>}
              <div className={row}><span className="text-muted-foreground">Phí vận chuyển ({o.shippingMethod === "EXPRESS" ? "nhanh" : "tiêu chuẩn"})</span><span>{formatVND(o.shippingFee)}</span></div>
              <div className={`${row} text-base font-semibold`}><span>Tổng cộng</span><span className="text-sale">{formatVND(o.total)}</span></div>
              {o.depositAmount ? <div className={row}><span className="text-muted-foreground">Tiền cọc</span><span>{formatVND(o.depositAmount)}</span></div> : null}
            </div>
          </Panel>

          <Panel title="Lịch sử xử lý">
            <ol className="space-y-3 border-l pl-4 text-sm">
              {o.history.map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-primary" />
                  <p className="font-medium">{h.from && h.from !== h.to ? `${ORDER_STATUS_LABELS[h.from as OrderStatus]} → ` : ""}{ORDER_STATUS_LABELS[h.to as OrderStatus]}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(h.at)} · {h.actor}</p>
                  {h.note && <p className="text-xs">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Khách hàng">
            <div className="space-y-1 text-sm">
              <p className="font-medium">{a.fullName} · {a.phone}</p>
              <p className="text-muted-foreground">{formatAddress(a)}</p>
              <p className="text-muted-foreground">{o.email}</p>
              {o.user ? (
                hasPermission(user.role, "customer:manage") ? <Link href={`/admin/khach-hang/${o.user.id}`} className="text-primary hover:underline">Tài khoản: {o.user.name}</Link> : <p>Tài khoản: {o.user.name}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Khách vãng lai</p>
              )}
            </div>
          </Panel>
          <Panel title="Thanh toán">
            <p className="text-sm">{PAYMENT_METHOD_LABELS[o.paymentMethod]} · <Pill tone={o.paymentStatus === "PAID" ? "green" : "gray"}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</Pill></p>
            {o.payments.map((p) => (
              <p key={p.id} className="mt-1 text-xs text-muted-foreground">{p.method} · {formatVND(p.amount)} · {p.status}{p.paidAt && ` · ${formatDateTime(p.paidAt)}`}</p>
            ))}
          </Panel>
          {o.vatInvoice && (
            <Panel title="Hóa đơn VAT">
              <p className="text-sm">{o.vatInvoice.companyName}<span className="block text-muted-foreground">MST {o.vatInvoice.taxCode} · {o.vatInvoice.address}</span></p>
            </Panel>
          )}
          {o.customerNote && <Panel title="Ghi chú của khách"><p className="text-sm">{o.customerNote}</p></Panel>}
          {o.cancelReason && <Panel title="Lý do hủy"><p className="text-sm">{o.cancelReason}</p></Panel>}
          <Panel title="Ghi chú nội bộ">
            <InternalNote orderId={o.id} initial={o.internalNote} canEdit />
          </Panel>
        </aside>
      </div>
    </>
  );
}
