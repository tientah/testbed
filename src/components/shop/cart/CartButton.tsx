"use client";

import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "./CartProvider";

export function CartButton() {
  const { count, setDrawerOpen } = useCart();
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="relative"
      onClick={() => setDrawerOpen(true)}
      aria-label={count ? `Giỏ hàng, ${count} sản phẩm` : "Giỏ hàng"}
    >
      <ShoppingCart />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Button>
  );
}
