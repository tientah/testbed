import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ProductCardData } from "@/lib/catalog-types";
import { ProductCard } from "./ProductCard";

/** Một hàng sản phẩm cuộn ngang (trang chủ, sản phẩm liên quan) */
export function ProductRow({ title, href, products }: { title: string; href?: string; products: ProductCardData[] }) {
  if (!products.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-xl font-bold">{title}</h2>
        {href && (
          <Link href={href} className="flex items-center text-sm text-primary hover:underline">
            Xem tất cả <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {products.map((p) => (
          <li key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[19%]">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
