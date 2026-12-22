import { CartDrawer } from "@/components/shop/cart/CartDrawer";
import { CartProvider } from "@/components/shop/cart/CartProvider";
import { Footer } from "./_components/Footer";
import { Header } from "./_components/Header";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <CartProvider>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
    </CartProvider>
  );
}
