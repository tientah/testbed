import type { Metadata } from "next";
import { Suspense } from "react";
import { Heart } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductGrid } from "@/components/shop/ProductCard";
import { requireUserPage } from "@/server/auth/session";
import { getProductCardsByIds } from "@/server/services/product.service";
import { wishlistIds } from "@/server/services/review.service";

export const metadata: Metadata = { title: "Sản phẩm yêu thích" };

export default function WishlistPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Sản phẩm yêu thích</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </section>
  );
}

async function List() {
  const user = await requireUserPage("/tai-khoan/yeu-thich");
  const products = await getProductCardsByIds(await wishlistIds(user.id));
  if (!products.length) return <EmptyState icon={Heart} title="Chưa có sản phẩm yêu thích" description='Bấm "Yêu thích" ở trang sản phẩm để lưu lại.' />;
  return <ProductGrid products={products} />;
}
