import type { Metadata } from "next";
import { CartPage } from "@/components/shop/cart/CartPage";

export const metadata: Metadata = { title: "Giỏ hàng", robots: { index: false } };

export default function Page() {
  return (
    <div className="container-page space-y-4 py-6">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      <CartPage />
    </div>
  );
}
