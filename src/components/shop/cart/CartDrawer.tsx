"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2, ShoppingBag } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api-client";
import { formatVND } from "@/lib/format";
import { useCart } from "./CartProvider";
import type { CartView } from "@/lib/cart-types";

/** Mini-cart: mở khi bấm icon giỏ hoặc vừa thêm sản phẩm */
export function CartDrawer() {
  const { drawerOpen, setDrawerOpen, setCount } = useCart();
  const [cart, setCart] = useState<CartView | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    let cancelled = false;
    api<CartView>("/api/cart")
      .then((c) => {
        if (cancelled) return;
        setError(false);
        setCart(c);
        setCount(c.totalQuantity);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [drawerOpen, setCount]);

  const close = () => setDrawerOpen(false);

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Giỏ hàng {cart ? `(${cart.totalQuantity})` : ""}</SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4">
          {error ? (
            <p className="text-sm text-destructive">Không tải được giỏ hàng, vui lòng thử lại.</p>
          ) : !cart ? (
            <div className="grid place-items-center py-16">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : cart.items.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Giỏ hàng trống"
              description="Hãy chọn vài món đồ công nghệ bạn thích nhé."
              action={
                <Button asChild onClick={close}>
                  <Link href="/">Tiếp tục mua sắm</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {cart.items.map((it) => (
                <li key={it.id} className="flex gap-3 py-3">
                  <ProductImage src={it.imageUrl} alt={it.productName} sizes="64px" className="size-16 shrink-0" />
                  <div className="min-w-0 flex-1 text-sm">
                    <Link href={`/san-pham/${it.productSlug}`} onClick={close} className="line-clamp-2 font-medium hover:text-primary">
                      {it.productName}
                    </Link>
                    <p className="text-xs text-muted-foreground">{it.variantName}</p>
                    <p className="mt-1 flex justify-between">
                      <span className="text-muted-foreground">x{it.quantity}</span>
                      <span className="font-semibold text-sale">{formatVND(it.price * it.quantity)}</span>
                    </p>
                    {!it.purchasable && <p className="text-xs text-destructive">Tạm hết hàng</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <SheetFooter className="border-t">
            <div className="flex justify-between text-sm">
              <span>Tạm tính ({cart.selectedCount} sản phẩm được chọn)</span>
              <span className="font-bold text-sale">{formatVND(cart.summary.subtotal)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline" size="lg" onClick={close}>
                <Link href="/gio-hang">Xem giỏ hàng</Link>
              </Button>
              <Button asChild size="lg" onClick={close} disabled={cart.selectedCount === 0}>
                <Link href="/thanh-toan">Thanh toán</Link>
              </Button>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
