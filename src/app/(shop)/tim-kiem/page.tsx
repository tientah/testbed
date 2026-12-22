import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { ListingSkeleton, ProductListing } from "../_components/ProductListing";

export const metadata: Metadata = { title: "Tìm kiếm sản phẩm", robots: { index: false } };

export default function SearchPage({ searchParams }: PageProps<"/tim-kiem">) {
  return (
    <div className="container-page space-y-4 py-6">
      <Suspense fallback={<ListingSkeleton />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchContent({ searchParams }: Pick<PageProps<"/tim-kiem">, "searchParams">) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  return (
    <>
      <Breadcrumb items={[{ label: "Tìm kiếm" }]} />
      <h1 className="text-2xl font-bold">{q ? <>Kết quả tìm kiếm cho “{q}”</> : "Tất cả sản phẩm"}</h1>
      <ProductListing scope={{}} searchParams={sp} basePath="/tim-kiem" />
    </>
  );
}
