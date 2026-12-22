"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api-client";

type CartContextValue = {
  count: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  refreshCount: () => Promise<void>;
  setCount: (n: number) => void;
  /** Thêm vào giỏ; trả về true nếu thành công */
  addToCart: (variantId: string, quantity: number, opts?: { openDrawer?: boolean }) => Promise<boolean>;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const refreshCount = useCallback(async () => {
    try {
      const r = await api<{ count: number }>("/api/cart/count");
      setCount(r.count);
    } catch {
      /* bỏ qua: chỉ là số trên icon */
    }
  }, []);

  useEffect(() => {
    api<{ count: number }>("/api/cart/count").then(
      (r) => setCount(r.count),
      () => {},
    );
  }, []);

  const addToCart = useCallback<CartContextValue["addToCart"]>(async (variantId, quantity, opts) => {
    try {
      const r = await api<{ count: number }>("/api/cart/items", { method: "POST", body: { variantId, quantity } });
      setCount(r.count);
      if (opts?.openDrawer !== false) setDrawerOpen(true);
      else toast.success("Đã thêm vào giỏ hàng");
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    }
  }, []);

  const value = useMemo(
    () => ({ count, drawerOpen, setDrawerOpen, refreshCount, setCount, addToCart }),
    [count, drawerOpen, refreshCount, addToCart],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart phải nằm trong <CartProvider>");
  return ctx;
}
