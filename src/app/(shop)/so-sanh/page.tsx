import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GitCompareArrows } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductImage } from "@/components/common/ProductImage";
import { RatingStars } from "@/components/common/RatingStars";
import { CompareFromStorage, RemoveFromCompare } from "@/components/shop/interaction/CompareRedirect";
import { formatVND } from "@/lib/format";
import { getCompareProducts } from "@/server/services/product.service";

export const metadata: Metadata = { title: "So sánh sản phẩm", robots: { index: false } };

export default function ComparePage({ searchParams }: PageProps<"/so-sanh">) {
  return (
    <div className="container-page space-y-4 py-6">
      <h1 className="text-2xl font-bold">So sánh sản phẩm</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/so-sanh">, "searchParams">) {
  const raw = (await searchParams).ids;
  const ids = typeof raw === "string" ? raw.split(",").filter((x) => /^[a-z0-9]{10,40}$/.test(x)).slice(0, 4) : [];
  const data = ids.length ? await getCompareProducts(ids) : null;
  if (!data || data.products.length === 0) {
    return (
      <>
        {raw === undefined && <CompareFromStorage />}
        <EmptyState icon={GitCompareArrows} title="Chưa có sản phẩm để so sánh" description='Bấm "So sánh" ở trang sản phẩm để thêm (tối đa 4).' />
      </>
    );
  }
  const cols = data.products;
  const cell = "border-b px-3 py-2 align-top text-sm";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[640px] table-fixed">
        <thead>
          <tr>
            <th scope="col" className="w-44 border-b p-3 text-left text-sm text-muted-foreground">Sản phẩm</th>
            {cols.map((p) => (
              <th key={p.id} scope="col" className="border-b p-3 text-left align-top font-normal">
                <Link href={`/san-pham/${p.slug}`} className="block space-y-2 hover:text-primary">
                  <ProductImage src={p.image} alt={p.name} sizes="160px" className="aspect-square w-full max-w-40" />
                  <span className="block font-semibold">{p.name}</span>
                </Link>
                <span className="block font-bold text-sale">{formatVND(p.minPrice)}</span>
                <RemoveFromCompare id={p.id} ids={cols.map((c) => c.id)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr><th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Thương hiệu</th>{cols.map((p) => <td key={p.id} className={cell}>{p.brand}</td>)}</tr>
          <tr><th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Đánh giá</th>{cols.map((p) => <td key={p.id} className={cell}><RatingStars value={p.ratingAvg} count={p.ratingCount} /></td>)}</tr>
          <tr><th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Bảo hành</th>{cols.map((p) => <td key={p.id} className={cell}>{p.warrantyMonths} tháng</td>)}</tr>
          <tr><th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Tình trạng</th>{cols.map((p) => <td key={p.id} className={cell}>{p.inStock ? "Còn hàng" : "Hết hàng"}</td>)}</tr>
          {data.groups.map((g) => [
            <tr key={g.name}><th colSpan={cols.length + 1} scope="colgroup" className="bg-surface px-3 py-2 text-left text-sm font-semibold">{g.name}</th></tr>,
            ...g.rows.map((r) => (
              <tr key={`${g.name}-${r.key}`}>
                <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>{r.label}</th>
                {r.values.map((v, i) => <td key={cols[i].id} className={cell}>{v}</td>)}
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}
