import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { getBrandBySlug } from "@/server/services/brand.service";
import { ListingSkeleton, ProductListing } from "../../_components/ProductListing";

export async function generateMetadata({ params }: PageProps<"/thuong-hieu/[slug]">): Promise<Metadata> {
  const brand = await getBrandBySlug((await params).slug);
  return brand ? { title: `Sản phẩm ${brand.name}` } : { title: "Không tìm thấy thương hiệu" };
}

export default function BrandPage({ params, searchParams }: PageProps<"/thuong-hieu/[slug]">) {
  return (
    <div className="container-page space-y-4 py-6">
      <Suspense fallback={<ListingSkeleton />}>
        <BrandContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BrandContent({ params, searchParams }: PageProps<"/thuong-hieu/[slug]">) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const brand = await getBrandBySlug(slug);
  if (!brand) notFound();
  return (
    <>
      <Breadcrumb items={[{ label: "Thương hiệu" }, { label: brand.name }]} />
      <h1 className="text-2xl font-bold">Sản phẩm {brand.name}</h1>
      <ProductListing scope={{ brandId: brand.id }} searchParams={sp} basePath={`/thuong-hieu/${brand.slug}`} />
    </>
  );
}
