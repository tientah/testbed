/** Khối hướng dẫn thanh toán trên trang đơn hàng (server component) */
import { formatDateTime, formatVND } from "@/lib/format";
import { PayButton } from "./PayButton";

export type PaymentPanelData = {
  code: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  amountDue: number;
  paymentDueAt: Date | null;
  bank: { bankName: string; bankBin: string; accountNumber: string; accountName: string } | null;
};

export function PaymentPanel({ d }: { d: PaymentPanelData }) {
  if (d.paymentMethod === "COD") {
    if (d.status === "CANCELLED") return null;
    return (
      <div className="rounded-xl border bg-amber-50 p-4 text-sm text-amber-900">
        Thanh toán khi nhận hàng: vui lòng chuẩn bị <strong>{formatVND(d.amountDue)}</strong>.
      </div>
    );
  }
  if (d.paymentStatus === "PAID" || d.paymentStatus === "REFUNDED" || d.paymentStatus === "PARTIALLY_REFUNDED") {
    return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">✓ Đơn hàng đã được thanh toán.</div>;
  }
  if (d.status !== "PENDING") return null;

  const due = d.paymentDueAt && <p className="text-xs text-muted-foreground">Hạn thanh toán: {formatDateTime(d.paymentDueAt)} — quá hạn đơn sẽ tự hủy.</p>;

  if (d.paymentMethod === "BANK_TRANSFER" && d.bank) {
    const qr = `https://img.vietqr.io/image/${d.bank.bankBin}-${d.bank.accountNumber}-compact2.png?amount=${d.amountDue}&addInfo=${encodeURIComponent(d.code)}&accountName=${encodeURIComponent(d.bank.accountName)}`;
    return (
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[200px_1fr] sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh QR động từ VietQR */}
        <img src={qr} alt={`Mã VietQR chuyển khoản ${formatVND(d.amountDue)} cho đơn ${d.code}`} width={200} height={200} className="mx-auto rounded-lg border bg-white" />
        <div className="space-y-1.5 text-sm">
          <h2 className="text-base font-semibold">Chuyển khoản ngân hàng</h2>
          <p>Quét mã bằng ứng dụng ngân hàng, hoặc chuyển khoản theo thông tin:</p>
          <dl className="grid grid-cols-[120px_1fr] gap-1">
            <dt className="text-muted-foreground">Ngân hàng</dt><dd className="font-medium">{d.bank.bankName}</dd>
            <dt className="text-muted-foreground">Số tài khoản</dt><dd className="font-mono font-medium">{d.bank.accountNumber}</dd>
            <dt className="text-muted-foreground">Chủ tài khoản</dt><dd className="font-medium">{d.bank.accountName}</dd>
            <dt className="text-muted-foreground">Số tiền</dt><dd className="font-semibold text-sale">{formatVND(d.amountDue)}</dd>
            <dt className="text-muted-foreground">Nội dung</dt><dd className="font-mono font-semibold">{d.code}</dd>
          </dl>
          <p className="text-muted-foreground">ShopNow sẽ xác nhận sau khi nhận được tiền (thường trong giờ làm việc).</p>
          {due}
        </div>
      </div>
    );
  }

  const name = d.paymentMethod === "VNPAY" ? "VNPay" : "MoMo";
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 text-center sm:p-6">
      <p className="text-sm">
        {d.paymentStatus === "FAILED" ? "Thanh toán chưa thành công. " : "Đơn hàng đang chờ thanh toán. "}
        Số tiền: <strong>{formatVND(d.amountDue)}</strong> qua {name}.
      </p>
      <PayButton code={d.code} label={d.paymentStatus === "FAILED" ? "Thanh toán lại" : `Thanh toán qua ${name}`} />
      {due}
    </div>
  );
}
