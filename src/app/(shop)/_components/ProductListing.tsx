import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";
import { ProductGrid } from "@/components/shop/ProductCard";
import { FilterPanel, FilterSheet } from "@/components/shop/listing/FilterPanel";
import { SortBar } from "@/components/shop/listing/SortBar";
import { countActiveFilters, parseProductQuery } from "@/lib/validators/product-query";
import { getFilters, listProducts, type ListScope } from "@/server/services/product.service";

type SP = Record<string, string | string[] | undefined>;

/** Lưới sản phẩm + bộ lọc + sắp xếp + phân trang — dùng cho danh mục, thương hiệu, tìm kiếm */
export async function ProductListing({
  scope,
  rootCategoryId,
  searchParams,
  basePath,
}: {
  scope: ListScope;
  rootCategoryId?: string;
  searchParams: SP;
  basePath: string;
}) {
  const query = parseProductQuery(searchParams);
  const [result, filters] = await Promise.all([
    listProducts(query, scope),
    getFilters({ ...scope, rootCategoryId, q: query.q }),
  ]);
  const flatParams = Object.fromEntries(
    Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const active = countActiveFilters(query);

  return (
    <div className="flex gap-6">
      <FilterPanel filters={filters} />
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{result.total.toLocaleString("vi-VN")}</span> sản phẩm
          </p>
          <div className="flex items-center gap-2">
            <FilterSheet filters={filters} activeCount={active} />
          </div>
        </div>
        <SortBar />
        {result.items.length ? (
          <ProductGrid products={result.items} />
        ) : (
          <EmptyState
            icon={SearchX}
            title="Không tìm thấy sản phẩm phù hợp"
            description={active ? "Hãy thử bỏ bớt bộ lọc hoặc đổi khoảng giá." : "Vui lòng thử từ khóa khác."}
          />
        )}
        <Pagination page={result.page} totalPages={result.totalPages} basePath={basePath} searchParams={flatParams} />
      </div>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="flex gap-6">
      <div className="hidden h-[480px] w-60 shrink-0 animate-pulse rounded-xl bg-muted lg:block" />
      <div className="flex-1 space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-muted" />
          ))}
        </ul>
      </div>
    </div>
  );
}

