import type { PricingResult } from "@/lib/pricing";
import { formatVND } from "@/lib/format";

/** Bảng tính tiền (giỏ hàng, thanh toán) */
export function OrderSummary({ summary, showShipping = true }: { summary: PricingResult; showShipping?: boolean }) {
  const row = "flex justify-between gap-4";
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
      <h2 className="mb-1 font-semibold">Thông tin đơn hàng</h2>
      <div className={row}>
        <span className="text-muted-foreground">Tạm tính</span>
        <span>{formatVND(summary.subtotal)}</span>
      </div>
      {summary.comboDiscount > 0 && (
        <div className={row}>
          <span className="text-muted-foreground">Giảm giá combo</span>
          <span className="text-emerald-600">-{formatVND(summary.comboDiscount)}</span>
        </div>
      )}
      {summary.voucher && (
        <div className={row}>
          <span className="text-muted-foreground">Mã {summary.voucher.code}</span>
          <span className="text-emerald-600">-{formatVND(summary.voucherDiscount)}</span>
        </div>
      )}
      {showShipping && (
        <div className={row}>
          <span className="text-muted-foreground">Phí vận chuyển</span>
          <span>
            {summary.shipping === null
              ? "Chọn địa chỉ để tính"
              : summary.shippingFee === 0
                ? "Miễn phí"
                : formatVND(summary.shippingFee)}
          </span>
        </div>
      )}
      {summary.subtotal > 0 && summary.freeShipRemaining > 0 && (
        <p className="rounded-md bg-primary/5 px-2 py-1.5 text-xs text-primary">
          Mua thêm {formatVND(summary.freeShipRemaining)} để được miễn phí giao hàng tiêu chuẩn
        </p>
      )}
      <div className={`${row} border-t pt-2 text-base font-semibold`}>
        <span>{showShipping ? "Tổng cộng" : "Tạm tính"}</span>
        <span className="text-sale">{formatVND(showShipping ? summary.total : summary.subtotal - summary.discountTotal)}</span>
      </div>
      <p className="text-right text-xs text-muted-foreground">(Đã bao gồm VAT)</p>
    </div>
  );
}
