import Link from "next/link";
import { ProductImage } from "@/components/common/ProductImage";
import { Price } from "@/components/common/Price";
import { RatingStars } from "@/components/common/RatingStars";
import type { ProductCardData } from "@/lib/catalog-types";
import { discountPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const TAG_LABELS = { HOT: "Hot", NEW: "Mới", INSTALLMENT_0: "Trả góp 0%" } as const;

export function ProductCard({ product, priority }: { product: ProductCardData; priority?: boolean }) {
  const pct = discountPercent(product.price, product.compareAtPrice);
  return (
    <Link
      href={`/san-pham/${product.slug}`}
      className="group flex h-full flex-col gap-2 rounded-xl border bg-card p-3 transition hover:border-primary/40 hover:shadow-md"
    >
      <div className="relative">
        <ProductImage src={product.imageUrl} alt={product.name} priority={priority} className={cn(!product.inStock && "opacity-60")} />
        <div className="absolute top-1 left-1 flex flex-col items-start gap-1">
          {pct > 0 && <span className="rounded bg-sale px-1.5 py-0.5 text-xs font-semibold text-white">-{pct}%</span>}
          {product.tags.map((t) => (
            <span
              key={t}
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] font-medium",
                t === "HOT" ? "bg-orange-500 text-white" : t === "NEW" ? "bg-emerald-500 text-white" : "bg-primary/10 text-primary",
              )}
            >
              {TAG_LABELS[t]}
            </span>
          ))}
        </div>
        {!product.inStock && (
          <span className="absolute right-1 bottom-1 rounded bg-foreground/80 px-1.5 py-0.5 text-xs text-background">Tạm hết hàng</span>
        )}
      </div>
      <h3 className="line-clamp-2 min-h-10 text-sm font-medium group-hover:text-primary">{product.name}</h3>
      {product.highlights.length > 0 && (
        <p className="line-clamp-1 text-xs text-muted-foreground">{product.highlights.join(" · ")}</p>
      )}
      <div className="mt-auto space-y-1">
        <Price price={product.price} compareAtPrice={product.compareAtPrice} from={product.hasPriceRange} size="sm" />
        <div className="flex items-center justify-between gap-2">
          <RatingStars value={product.ratingAvg} count={product.ratingCount} />
          {product.soldCount > 0 && (
            <span className="text-[11px] text-muted-foreground">Đã bán {product.soldCount.toLocaleString("vi-VN")}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, className }: { products: ProductCardData[]; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)}>
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="space-y-2 rounded-xl border p-3">
          <div className="aspect-square animate-pulse rounded-lg bg-muted" />
          <div className="h-4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}
