"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductImage } from "@/components/common/ProductImage";
import { AddressFields, EMPTY_ADDRESS, type AddressDraft } from "@/components/shop/address/AddressFields";
import { useCart } from "@/components/shop/cart/CartProvider";
import { OrderSummary } from "@/components/shop/cart/OrderSummary";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import type { CartView } from "@/lib/cart-types";
import type { PaymentMethod, ShippingMethod } from "@/lib/constants";
import { formatVND } from "@/lib/format";
import { fieldErrors } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { formatAddress } from "@/lib/validators/address";
import { checkoutSchema } from "@/lib/validators/checkout";

export type SavedAddress = {
  id: string;
  fullName: string;
  phone: string;
  provinceCode: string;
  provinceName: string;
  wardName: string;
  street: string;
  isDefault: boolean;
};

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; hint: string }[] = [
  { value: "COD", label: "Thanh toán khi nhận hàng (COD)", hint: "Trả tiền mặt cho nhân viên giao hàng" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản ngân hàng (VietQR)", hint: "Quét mã QR, shop xác nhận khi nhận được tiền" },
  { value: "VNPAY", label: "VNPay (ATM / Visa / QR)", hint: "Thanh toán ngay qua cổng VNPay" },
  { value: "MOMO", label: "Ví MoMo", hint: "Thanh toán ngay bằng ví MoMo" },
];

/** Thanh toán một trang — FE-31, FE-32 */
export function CheckoutForm({
  user,
  addresses,
  expressSurcharge,
  codMaxAmount,
  enabledPayments,
}: {
  user: { name: string; email: string; phone: string | null } | null;
  addresses: SavedAddress[];
  expressSurcharge: number;
  codMaxAmount: number;
  enabledPayments: PaymentMethod[];
}) {
  const router = useRouter();
  const { refreshCount } = useCart();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [cart, setCart] = useState<CartView | null>(null);
  const [email, setEmail] = useState("");
  const [addressId, setAddressId] = useState<string>(() => addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "new");
  const [draft, setDraft] = useState<AddressDraft>({ ...EMPTY_ADDRESS, fullName: user?.name ?? "", phone: user?.phone ?? "" });
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>("STANDARD");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(enabledPayments[0] ?? "COD");
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [wantVat, setWantVat] = useState(false);
  const [vat, setVat] = useState({ companyName: "", taxCode: "", address: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const provinceCode = useMemo(
    () => (addressId === "new" ? draft.provinceCode : addresses.find((a) => a.id === addressId)?.provinceCode) || null,
    [addressId, draft.provinceCode, addresses],
  );

  const phone = useMemo(
    () => (addressId === "new" ? draft.phone : addresses.find((a) => a.id === addressId)?.phone) || null,
    [addressId, draft.phone, addresses],
  );
  const previewBody = useMemo(() => ({ provinceCode, shippingMethod, voucherCode, phone }), [provinceCode, shippingMethod, voucherCode, phone]);

  const loadPreview = useCallback(async () => {
    try {
      setCart(await api<CartView>("/api/cart/preview", { method: "POST", body: previewBody }));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }, [previewBody]);

  useEffect(() => {
    let cancelled = false;
    api<CartView>("/api/cart/preview", { method: "POST", body: previewBody }).then(
      (c) => !cancelled && setCart(c),
      (e) => toast.error(errorMessage(e)),
    );
    return () => {
      cancelled = true;
    };
  }, [previewBody]);

  if (!cart) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const items = cart.items.filter((i) => i.selected && i.purchasable);
  if (!items.length) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Chưa có sản phẩm nào để thanh toán"
        description="Hãy chọn sản phẩm trong giỏ hàng trước khi đặt hàng."
        action={
          <Button asChild>
            <Link href="/gio-hang">Về giỏ hàng</Link>
          </Button>
        }
      />
    );
  }

  const summary = cart.summary;
  const codTooHigh = summary.total > codMaxAmount;
  const pre = cart.preorder;
  const preorderBlocked = (m: PaymentMethod) => !!pre && m !== "VNPAY" && m !== "MOMO";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      idempotencyKey,
      email: user ? undefined : email.trim(),
      addressId: addressId === "new" ? undefined : addressId,
      shippingAddress: addressId === "new" ? draft : undefined,
      shippingMethod,
      paymentMethod,
      note: note.trim() || undefined,
      vatInvoice: wantVat ? vat : null,
      voucherCode: summary.voucher ? summary.voucher.code : undefined,
      expectedTotal: summary.total,
    };
    const parsed = checkoutSchema.safeParse(payload);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      // Lỗi trong shippingAddress.x → hiển thị ở trường x của form địa chỉ
      for (const [k, v] of Object.entries(errs)) if (k.startsWith("shippingAddress.")) errs[k.slice(16)] = v;
      setErrors(errs);
      toast.error("Vui lòng kiểm tra lại thông tin đặt hàng");
      return;
    }
    if (!user && !payload.email) {
      setErrors({ email: "Vui lòng nhập email để nhận thông tin đơn hàng" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const r = await api<{ orderCode: string; paymentUrl: string | null }>("/api/checkout", { method: "POST", body: parsed.data });
      void refreshCount();
      router.push(r.paymentUrl ?? `/dat-hang-thanh-cong/${r.orderCode}`);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError) {
        if (err.code === "PRICE_CHANGED" || err.code === "OUT_OF_STOCK" || err.code === "VOUCHER_INVALID") {
          toast.error(err.message);
          await loadPreview();
          return;
        }
        const field = (err.details as { field?: string } | undefined)?.field;
        if (field) setErrors({ [field]: err.message });
      }
      toast.error(errorMessage(err));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {!user && (
          <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Thông tin liên hệ</h2>
              <Link href="/dang-nhap?callbackUrl=/thanh-toan" className="text-sm text-primary hover:underline">
                Đăng nhập để dùng địa chỉ đã lưu
              </Link>
            </div>
            <FormField
              id="checkout-email"
              label="Email nhận thông tin đơn hàng"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
          </section>
        )}

        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="font-semibold">Địa chỉ nhận hàng</h2>
          {addresses.length > 0 && (
            <div className="space-y-2" role="radiogroup" aria-label="Chọn địa chỉ">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border p-3 text-sm",
                    addressId === a.id && "border-primary bg-primary/5",
                  )}
                >
                  <input type="radio" name="address" className="mt-1 accent-primary" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <span>
                    <span className="font-medium">{a.fullName}</span> · {a.phone}
                    {a.isDefault && <span className="ml-2 rounded bg-primary/10 px-1.5 text-xs text-primary">Mặc định</span>}
                    <span className="block text-muted-foreground">{formatAddress(a)}</span>
                  </span>
                </label>
              ))}
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm", addressId === "new" && "border-primary bg-primary/5")}>
                <input type="radio" name="address" className="accent-primary" checked={addressId === "new"} onChange={() => setAddressId("new")} />
                Giao đến địa chỉ khác
              </label>
            </div>
          )}
          {addressId === "new" && <AddressFields idPrefix="checkout-addr" value={draft} onChange={setDraft} errors={errors} />}
          {errors.addressId && <p className="text-sm text-destructive">{errors.addressId}</p>}
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="font-semibold">Phương thức giao hàng</h2>
          {(
            [
              ["STANDARD", "Giao tiêu chuẩn", summary.shipping && shippingMethod === "STANDARD" ? summary.shipping.estimatedDays : null],
              ["EXPRESS", `Giao nhanh (+${formatVND(expressSurcharge)})`, "Ưu tiên xử lý và giao sớm hơn"],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={value} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 text-sm", shippingMethod === value && "border-primary bg-primary/5")}>
              <input type="radio" name="shipping" className="mt-1 accent-primary" checked={shippingMethod === value} onChange={() => setShippingMethod(value)} />
              <span>
                <span className="font-medium">{label}</span>
                {hint && <span className="block text-muted-foreground">{hint}</span>}
              </span>
            </label>
          ))}
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="font-semibold">Phương thức thanh toán</h2>
          {pre && (
            <div role="note" className={cn("rounded-lg border p-3 text-sm", pre.valid ? "border-amber-300 bg-amber-50 text-amber-900" : "border-destructive text-destructive")}>
              {pre.valid ? (
                <>Đơn đặt trước: cọc <strong>{formatVND(pre.deposit)}</strong> qua VNPay/MoMo trong 24 giờ, phần còn lại ({formatVND(summary.total - pre.deposit)}) thanh toán khi nhận hàng{pre.eta ? `, dự kiến có hàng ${new Date(pre.eta).toLocaleDateString("vi-VN")}` : ""}.</>
              ) : (
                <>Đơn đặt trước chỉ gồm một sản phẩm. Vui lòng quay lại giỏ hàng và bỏ chọn các sản phẩm khác.</>
              )}
            </div>
          )}
          {PAYMENT_OPTIONS.map((o) => {
            if (!enabledPayments.includes(o.value)) return null;
            const disabled = (o.value === "COD" && codTooHigh) || preorderBlocked(o.value);
            return (
              <label
                key={o.value}
                className={cn(
                  "flex gap-3 rounded-lg border p-3 text-sm",
                  disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                  paymentMethod === o.value && !disabled && "border-primary bg-primary/5",
                )}
              >
                <input
                  type="radio"
                  name="payment"
                  className="mt-1 accent-primary"
                  disabled={disabled}
                  checked={paymentMethod === o.value}
                  onChange={() => setPaymentMethod(o.value)}
                />
                <span>
                  <span className="font-medium">{o.label}</span>
                  <span className="block text-muted-foreground">
                    {o.value === "COD" && codTooHigh ? `Chỉ áp dụng cho đơn đến ${formatVND(codMaxAmount)}` : o.hint}
                  </span>
                </span>
              </label>
            );
          })}
          {errors.paymentMethod && <p className="text-sm text-destructive">{errors.paymentMethod}</p>}
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
          <div className="space-y-1.5">
            <Label htmlFor="checkout-note">Ghi chú cho đơn hàng (không bắt buộc)</Label>
            <Textarea id="checkout-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: giao giờ hành chính" />
            {errors.note && <p className="text-sm text-destructive">{errors.note}</p>}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={wantVat} onCheckedChange={(c) => setWantVat(!!c)} /> Xuất hóa đơn công ty (VAT)
          </label>
          {wantVat && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="vat-company" label="Tên công ty" value={vat.companyName} onChange={(e) => setVat({ ...vat, companyName: e.target.value })} error={errors["vatInvoice.companyName"]} />
              <FormField id="vat-tax" label="Mã số thuế" inputMode="numeric" value={vat.taxCode} onChange={(e) => setVat({ ...vat, taxCode: e.target.value })} error={errors["vatInvoice.taxCode"]} />
              <div className="sm:col-span-2">
                <FormField id="vat-address" label="Địa chỉ công ty" value={vat.address} onChange={(e) => setVat({ ...vat, address: e.target.value })} error={errors["vatInvoice.address"]} />
              </div>
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <h2 className="font-semibold">Sản phẩm ({items.length})</h2>
            <Link href="/gio-hang" className="text-primary hover:underline">
              Sửa
            </Link>
          </div>
          <ul className="max-h-72 divide-y overflow-y-auto">
            {items.map((it) => (
              <li key={it.id} className="flex gap-3 py-2 text-sm">
                <ProductImage src={it.imageUrl} alt={it.productName} sizes="48px" className="size-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-medium">{it.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {it.variantName} · x{it.quantity}
                  </p>
                </div>
                <span className="font-medium">{formatVND(it.price * it.quantity)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2 rounded-xl border bg-card p-4">
          <Label htmlFor="voucher">Mã giảm giá</Label>
          <div className="flex gap-2">
            <input
              id="voucher"
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setVoucherCode(voucherInput.trim() || null);
                }
              }}
              placeholder="Nhập mã"
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-3 text-sm uppercase"
            />
            {voucherCode ? (
              <Button type="button" variant="outline" className="h-10" onClick={() => { setVoucherCode(null); setVoucherInput(""); }}>Bỏ mã</Button>
            ) : (
              <Button type="button" variant="outline" className="h-10" disabled={!voucherInput.trim()} onClick={() => setVoucherCode(voucherInput.trim())}>Áp dụng</Button>
            )}
          </div>
          {voucherCode && summary.voucherError && <p className="text-sm text-destructive" role="alert">{summary.voucherError}</p>}
          {summary.voucher && <p className="text-sm text-emerald-600">Đã áp dụng mã {summary.voucher.code}: giảm {formatVND(summary.voucherDiscount)}</p>}
        </div>
        <OrderSummary summary={summary} />
        <Button type="submit" size="lg" className="h-12 w-full" disabled={submitting || (paymentMethod === "COD" && codTooHigh) || preorderBlocked(paymentMethod) || (!!pre && !pre.valid)}>
          {submitting && <Loader2 className="animate-spin" />} {paymentMethod === "VNPAY" || paymentMethod === "MOMO" ? "Đặt hàng và thanh toán" : "Đặt hàng"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Bằng việc đặt hàng, bạn đồng ý với{" "}
          <Link href="/trang/dieu-khoan" className="underline">
            điều khoản sử dụng
          </Link>{" "}
          của ShopNow.
        </p>
      </aside>
    </form>
  );
}
