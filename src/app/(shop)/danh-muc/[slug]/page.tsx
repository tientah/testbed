import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StaticBanner } from "@/components/shop/BannerSlider";
import { getBanners } from "@/server/services/banner.service";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { getCategoryContext } from "@/server/services/product.service";
import { ListingSkeleton, ProductListing } from "../../_components/ProductListing";

export async function generateMetadata({ params }: PageProps<"/danh-muc/[slug]">): Promise<Metadata> {
  const cat = await getCategoryContext((await params).slug);
  return cat ? { title: cat.name, description: `Mua ${cat.name} chính hãng, giá tốt tại ShopNow` } : { title: "Không tìm thấy danh mục" };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/danh-muc/[slug]">) {
  return (
    <div className="container-page space-y-4 py-6">
      <Suspense fallback={<ListingSkeleton />}>
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/danh-muc/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const cat = await getCategoryContext(slug);
  if (!cat) notFound();
  const categoryBanners = await getBanners("CATEGORY", cat.id);

  return (
    <>
      <Breadcrumb items={cat.breadcrumb.map((b) => ({ label: b.name, href: `/danh-muc/${b.slug}` }))} />
      <h1 className="text-2xl font-bold">{cat.name}</h1>
      {categoryBanners.length > 0 && <StaticBanner b={categoryBanners[0]} className="aspect-[4/1]" />}
      {cat.children.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {cat.children.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/danh-muc/${c.slug}`}
                className="inline-block rounded-full border bg-card px-3 py-1.5 text-sm hover:border-primary hover:text-primary"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ProductListing
        scope={{ categoryIds: cat.subtreeIds }}
        rootCategoryId={cat.rootId}
        searchParams={sp}
        basePath={`/danh-muc/${cat.slug}`}
      />
    </>
  );
}
