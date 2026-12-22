"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { Price } from "@/components/common/Price";
import { ProductImage } from "@/components/common/ProductImage";
import { QuantityInput } from "@/components/common/QuantityInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api, errorMessage } from "@/lib/api-client";
import type { CartItemView, CartView } from "@/lib/cart-types";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCart } from "./CartProvider";
import { OrderSummary } from "./OrderSummary";

function issueText(it: CartItemView): string | null {
  switch (it.issue) {
    case "UNAVAILABLE":
      return "Sản phẩm đã ngừng kinh doanh";
    case "OUT_OF_STOCK":
      return "Sản phẩm tạm hết hàng";
    case "QTY_REDUCED":
      return `Chỉ còn ${it.available} sản phẩm — đã giảm số lượng`;
    case "PRICE_CHANGED":
      return `Giá đã thay đổi từ ${formatVND(it.previousPrice ?? 0)}`;
    default:
      return null;
  }
}

/** Trang giỏ hàng — FE-30 */
export function CartPage() {
  const { setCount } = useCart();
  const [cart, setCart] = useState<CartView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const apply = useCallback(
    (c: CartView) => {
      setCart(c);
      setCount(c.totalQuantity);
    },
    [setCount],
  );

  useEffect(() => {
    api<CartView>("/api/cart").then(apply, (e) => toast.error(errorMessage(e)));
  }, [apply]);

  async function run(key: string, fn: () => Promise<CartView>) {
    setBusy(key);
    try {
      apply(await fn());
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const patch = (id: string, body: { quantity?: number; selected?: boolean }) =>
    run(id, () => api<CartView>(`/api/cart/items/${id}`, { method: "PATCH", body }));
  const remove = (id: string) => run(id, () => api<CartView>(`/api/cart/items/${id}`, { method: "DELETE" }));
  const selectAll = (selected: boolean) => run("all", () => api<CartView>("/api/cart/select", { method: "POST", body: { selected } }));

  if (!cart) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!cart.items.length) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Giỏ hàng của bạn đang trống"
        description="Khám phá điện thoại, laptop và phụ kiện chính hãng với giá tốt."
        action={
          <Button asChild>
            <Link href="/">Tiếp tục mua sắm</Link>
          </Button>
        }
      />
    );
  }

  const purchasable = cart.items.filter((i) => i.purchasable);
  const allSelected = purchasable.length > 0 && purchasable.every((i) => i.selected);
  const warnings = cart.items.filter((i) => i.issue);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {warnings.length > 0 && (
          <div role="alert" className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="size-5 shrink-0" aria-hidden />
            Một số sản phẩm trong giỏ đã thay đổi giá hoặc tồn kho. Vui lòng kiểm tra lại trước khi đặt hàng.
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox checked={allSelected} disabled={busy !== null || !purchasable.length} onCheckedChange={(c) => selectAll(!!c)} />
            Chọn tất cả ({purchasable.length})
          </label>
        </div>

        <ul className="divide-y rounded-xl border bg-card">
          {cart.items.map((it) => {
            const note = issueText(it);
            return (
              <li key={it.id} className={cn("flex gap-3 p-4", busy === it.id && "opacity-60")}>
                <Checkbox
                  className="mt-7"
                  checked={it.selected && it.purchasable}
                  disabled={!it.purchasable || busy !== null}
                  onCheckedChange={(c) => patch(it.id, { selected: !!c })}
                  aria-label={`Chọn ${it.productName}`}
                />
                <Link href={`/san-pham/${it.productSlug}`} className="shrink-0">
                  <ProductImage src={it.imageUrl} alt={it.productName} sizes="80px" className="size-20" />
                </Link>
                <div className="min-w-0 flex-1 space-y-1">
                  <Link href={`/san-pham/${it.productSlug}`} className="line-clamp-2 text-sm font-medium hover:text-primary">
                    {it.productName}
                  </Link>
                  <p className="text-xs text-muted-foreground">{it.variantName}</p>
                  {it.isSale && <span className="inline-block rounded bg-sale px-1.5 text-[11px] font-semibold text-white">⚡ Flash sale</span>}
                  {it.preorder && <span className="inline-block rounded bg-amber-500 px-1.5 text-[11px] font-semibold text-white">Đặt trước</span>}
                  {note && (
                    <p className={cn("text-xs", it.purchasable ? "text-amber-700" : "text-destructive")}>{note}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Price price={it.price} compareAtPrice={it.compareAtPrice} size="sm" />
                    <div className="flex items-center gap-2">
                      {it.purchasable && (
                        <QuantityInput
                          value={it.quantity}
                          max={Math.max(1, it.maxQuantity)}
                          disabled={busy !== null}
                          onChange={(q) => q !== it.quantity && patch(it.id, { quantity: q })}
                        />
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy !== null}
                        onClick={() => remove(it.id)}
                        aria-label={`Xóa ${it.productName} khỏi giỏ`}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <OrderSummary summary={cart.summary} showShipping={false} />
        <Button asChild size="lg" className="h-12 w-full" disabled={!cart.selectedCount}>
          {cart.selectedCount ? (
            <Link href="/thanh-toan">Tiến hành đặt hàng ({cart.selectedCount})</Link>
          ) : (
            <span aria-disabled>Chọn sản phẩm để đặt hàng</span>
          )}
        </Button>
      </aside>
    </div>
  );
}
