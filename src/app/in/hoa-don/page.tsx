import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAYMENT_METHOD_LABELS } from "@/lib/admin-labels";
import { formatDateTime, formatVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";
import { db } from "@/server/db";
import { getSetting } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "In hóa đơn / phiếu giao" };

type Addr = { fullName: string; phone: string; street: string; wardName?: string; provinceName?: string };

/** /in/hoa-don?codes=A,B&type=invoice|delivery — in nhiều đơn, mỗi đơn một trang */
export default async function PrintInvoicePage({ searchParams }: PageProps<"/in/hoa-don">) {
  const sp = await searchParams;
  const user = await requireAdminPage("/admin/don-hang");
  if (!hasPermission(user.role, "order:view")) notFound();
  const codes = (typeof sp.codes === "string" ? sp.codes : "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean).slice(0, 50);
  const delivery = sp.type === "delivery";
  if (!codes.length) notFound();
  const [orders, shop] = await Promise.all([
    db.order.findMany({ where: { code: { in: codes } }, orderBy: { createdAt: "asc" }, include: { items: { include: { serials: { include: { serial: { select: { serial: true } } } } } } } }),
    getSetting("shop"),
  ]);
  if (!orders.length) notFound();
  return (
    <>
      {orders.map((o) => {
        const a = JSON.parse(o.shippingAddress) as Addr;
        const vat = o.vatInvoice ? (JSON.parse(o.vatInvoice) as { companyName: string; taxCode: string; address: string }) : null;
        const cod = o.paymentStatus === "PAID" ? 0 : o.depositAmount !== null ? o.total - o.depositAmount : o.paymentMethod === "COD" ? o.total : 0;
        return (
          <article key={o.id} className="mx-auto max-w-[190mm] p-6 text-sm break-after-page">
            <header className="flex justify-between border-b-2 border-black pb-3">
              <div>
                <p className="text-lg font-bold">{shop.name}</p>
                <p>{shop.address}</p>
                <p>Hotline: {shop.hotline} · {shop.email}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold uppercase">{delivery ? "Phiếu giao hàng" : "Hóa đơn bán hàng"}</p>
                <p>Mã đơn: <strong>{o.code}</strong></p>
                <p>Ngày đặt: {formatDateTime(o.createdAt)}</p>
                {o.trackingCode && <p>Vận đơn: {o.carrier} {o.trackingCode}</p>}
              </div>
            </header>
            <section className="grid grid-cols-2 gap-4 py-3">
              <div>
                <p className="font-semibold">Người nhận</p>
                <p>{a.fullName} · {a.phone}</p>
                <p>{[a.street, a.wardName, a.provinceName].filter(Boolean).join(", ")}</p>
              </div>
              <div>
                <p className="font-semibold">Thanh toán</p>
                <p>{PAYMENT_METHOD_LABELS[o.paymentMethod] ?? o.paymentMethod} · {o.paymentStatus === "PAID" ? "đã thanh toán" : "chưa thanh toán"}</p>
                {vat && !delivery && <p>Xuất VAT: {vat.companyName} · MST {vat.taxCode}</p>}
              </div>
            </section>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-y border-black text-left">
                  <th className="py-1">#</th><th>Sản phẩm</th><th className="text-right">SL</th>
                  {!delivery && <><th className="text-right">Đơn giá</th><th className="text-right">Thành tiền</th></>}
                </tr>
              </thead>
              <tbody>
                {o.items.map((it, i) => (
                  <tr key={it.id} className="border-b border-dashed align-top">
                    <td className="py-1">{i + 1}</td>
                    <td>{it.productName} ({it.variantName})<span className="block text-xs">SKU {it.sku}{it.serials.length ? ` · IMEI/Serial: ${it.serials.map((s) => s.serial.serial).join(", ")}` : ""} · BH {it.warrantyMonths} tháng</span></td>
                    <td className="text-right">{it.quantity}</td>
                    {!delivery && <><td className="text-right">{formatVND(it.unitPrice)}</td><td className="text-right">{formatVND(it.lineTotal)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto mt-3 w-72 space-y-0.5">
              {!delivery && (
                <>
                  <div className="flex justify-between"><dt>Tạm tính</dt><dd>{formatVND(o.subtotal)}</dd></div>
                  {o.comboDiscount > 0 && <div className="flex justify-between"><dt>Giảm combo</dt><dd>−{formatVND(o.comboDiscount)}</dd></div>}
                  {o.voucherDiscount > 0 && <div className="flex justify-between"><dt>Voucher {o.voucherCode}</dt><dd>−{formatVND(o.voucherDiscount)}</dd></div>}
                  <div className="flex justify-between"><dt>Phí vận chuyển</dt><dd>{formatVND(o.shippingFee)}</dd></div>
                  <div className="flex justify-between border-t border-black pt-1 font-bold"><dt>Tổng cộng</dt><dd>{formatVND(o.total)}</dd></div>
                </>
              )}
              <div className="flex justify-between text-base font-bold"><dt>Thu hộ (COD)</dt><dd>{formatVND(cod)}</dd></div>
            </dl>
            {o.customerNote && <p className="mt-3">Ghi chú của khách: {o.customerNote}</p>}
            <footer className="mt-10 grid grid-cols-2 text-center">
              <div><p className="font-semibold">Người nhận hàng</p><p className="text-xs">(ký, ghi rõ họ tên)</p></div>
              <div><p className="font-semibold">{delivery ? "Nhân viên giao" : "Người bán hàng"}</p><p className="text-xs">(ký, ghi rõ họ tên)</p></div>
            </footer>
          </article>
        );
      })}
    </>
  );
}
