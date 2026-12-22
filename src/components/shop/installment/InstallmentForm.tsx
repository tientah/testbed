"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { fieldErrors } from "@/lib/form-errors";
import { installmentRequestSchema } from "@/lib/validators/installment";
import { formatVND } from "@/lib/format";
import { installmentMonthly } from "@/lib/pricing";

const DOWN = [0, 10, 20, 30, 40, 50];

export function InstallmentForm({ variantId, price, terms }: { variantId: string; price: number; terms: { months: number; rate: number }[] }) {
  const [down, setDown] = useState(30);
  const [months, setMonths] = useState(terms.find((t) => t.months === 6)?.months ?? terms[0]?.months ?? 6);
  const [f, setF] = useState({ fullName: "", phone: "", idNumber: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const downPayment = Math.floor((price * down) / 100);
  const rate = terms.find((t) => t.months === months)?.rate ?? 0;
  const monthly = installmentMonthly(price, downPayment, months, rate);

  if (done) return <p role="status" className="flex items-center gap-2 rounded-xl border bg-emerald-50 p-4 text-emerald-800"><CheckCircle2 /> Đã nhận đăng ký. Nhân viên ShopNow sẽ gọi cho bạn trong giờ làm việc để hoàn tất hồ sơ.</p>;

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = installmentRequestSchema.safeParse({ variantId, ...f, downPercent: down, termMonths: months });
        if (!parsed.success) return setErrors(fieldErrors(parsed.error));
        setErrors({});
        setBusy(true);
        try {
          await api("/api/installments", { method: "POST", body: parsed.data });
          setDone(true);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Trả trước</legend>
        <div className="flex flex-wrap gap-2">
          {DOWN.map((d) => <Button key={d} type="button" size="sm" variant={d === down ? "default" : "outline"} aria-pressed={d === down} onClick={() => setDown(d)}>{d}%</Button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Kỳ hạn</legend>
        <div className="flex flex-wrap gap-2">
          {terms.map((t) => <Button key={t.months} type="button" size="sm" variant={t.months === months ? "default" : "outline"} aria-pressed={t.months === months} onClick={() => setMonths(t.months)}>{t.months} tháng{t.rate === 0 ? " · 0%" : ""}</Button>)}
        </div>
      </fieldset>
      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-4 text-sm">
        <dt>Giá sản phẩm</dt><dd className="text-right">{formatVND(price)}</dd>
        <dt>Trả trước</dt><dd className="text-right">{formatVND(downPayment)}</dd>
        <dt>Lãi cả kỳ hạn</dt><dd className="text-right">{(rate * 100).toFixed(1)}%</dd>
        <dt className="font-semibold">Góp mỗi tháng (ước tính)</dt><dd className="text-right text-lg font-bold text-sale">{formatVND(monthly)}</dd>
      </dl>
      <p className="text-xs text-muted-foreground">Số liệu tham khảo; khoản vay thực tế do công ty tài chính duyệt.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField id="ins-name" label="Họ tên" value={f.fullName} error={errors.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
        <FormField id="ins-phone" label="Số điện thoại" inputMode="tel" value={f.phone} error={errors.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <FormField id="ins-id" label="CCCD (không bắt buộc)" inputMode="numeric" value={f.idNumber} error={errors.idNumber} onChange={(e) => setF({ ...f, idNumber: e.target.value })} />
      </div>
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Đăng ký trả góp</Button>
    </form>
  );
}
