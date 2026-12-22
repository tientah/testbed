import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { ProductRow } from "@/components/shop/ProductRow";
import { ProductMain } from "@/components/shop/product/ProductMain";
import { RecentlyViewed } from "@/components/shop/product/RecentlyViewed";
import { ProductActions } from "@/components/shop/interaction/ProductActions";
import { ComboSection, QuestionsSection, ReviewsSection } from "./Interactions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getProductDetail, getRelatedProducts } from "@/server/services/product.service";

const loadProduct = cache(getProductDetail);

export async function generateMetadata({ params }: PageProps<"/san-pham/[slug]">): Promise<Metadata> {
  const p = await loadProduct((await params).slug);
  if (!p) return { title: "Không tìm thấy sản phẩm" };
  return {
    title: p.metaTitle ?? p.name,
    description: p.metaDescription ?? p.shortDescription ?? undefined,
    openGraph: { images: p.images[0] ? [p.images[0].url] : undefined },
  };
}

export default function ProductPage({ params, searchParams }: PageProps<"/san-pham/[slug]">) {
  return (
    <div className="container-page space-y-8 py-6">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params, searchParams }: PageProps<"/san-pham/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const reviewPage = Math.max(1, Number(sp.rp) || 1);
  const p = await loadProduct(slug);
  if (!p) notFound();
  const related = await getRelatedProducts(p.id, p.categoryId);
  const prices = p.variants.map((v) => v.price);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: p.images.map((i) => i.url),
    brand: { "@type": "Brand", name: p.brand.name },
    sku: p.variants[0]?.sku,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "VND",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      availability: p.variants.some((v) => v.available > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    ...(p.ratingCount > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAvg, reviewCount: p.ratingCount } }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumb items={[...p.breadcrumb.map((b) => ({ label: b.name, href: `/danh-muc/${b.slug}` })), { label: p.name }]} />
      <ProductMain product={p} />
      <ProductActions productId={p.id} />
      <ComboSection productId={p.id} />

      <Tabs defaultValue={p.specs.length ? "specs" : "description"} className="rounded-xl border bg-card p-4 sm:p-6">
        <TabsList>
          <TabsTrigger value="specs">Thông số kỹ thuật</TabsTrigger>
          <TabsTrigger value="description">Mô tả sản phẩm</TabsTrigger>
        </TabsList>
        <TabsContent value="specs" className="pt-4">
          {p.specs.length ? (
            <div className="space-y-5">
              {p.specs.map((g) => (
                <table key={g.name} className="w-full text-sm">
                  <caption className="mb-2 text-left font-semibold">{g.name}</caption>
                  <tbody>
                    {g.items.map((it) => (
                      <tr key={it.key} className="odd:bg-surface">
                        <th scope="row" className="w-2/5 px-3 py-2 text-left font-normal text-muted-foreground">
                          {it.label}
                        </th>
                        <td className="px-3 py-2">{it.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Chưa có thông số.</p>
          )}
        </TabsContent>
        <TabsContent value="description" className="pt-4">
          {p.description ? (
            // Nội dung do quản trị viên nhập — đã làm sạch (sanitize-html) khi lưu
            <div className="prose-sm max-w-none space-y-3 text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: p.description }} />
          ) : (
            <p className="text-sm text-muted-foreground">{p.shortDescription ?? "Chưa có mô tả."}</p>
          )}
        </TabsContent>
      </Tabs>

      <div className="grid gap-6 lg:grid-cols-2">
        <ReviewsSection productId={p.id} slug={p.slug} ratingAvg={p.ratingAvg} ratingCount={p.ratingCount} page={reviewPage} />
        <QuestionsSection productId={p.id} slug={p.slug} />
      </div>

      <ProductRow title="Sản phẩm tương tự" href={`/danh-muc/${p.breadcrumb.at(-1)?.slug ?? ""}`} products={related} />
      <RecentlyViewed currentId={p.id} />
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="aspect-square animate-pulse rounded-xl bg-muted" />
      <div className="space-y-4">
        <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-24 animate-pulse rounded bg-muted" />
        <div className="h-12 w-80 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
