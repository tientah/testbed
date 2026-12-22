import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductImage } from "@/components/common/ProductImage";
import { InstallmentForm } from "@/components/shop/installment/InstallmentForm";
import { formatVND } from "@/lib/format";
import { installmentQuote } from "@/server/services/installment.service";

export const metadata: Metadata = { title: "Mua trả góp", description: "Đăng ký mua trả góp 0% qua công ty tài chính tại ShopNow." };

export default function InstallmentPage({ searchParams }: PageProps<"/tra-gop">) {
  return (
    <div className="container-page max-w-3xl space-y-6 py-8">
      <h1 className="text-2xl font-bold">Mua trả góp</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/tra-gop">, "searchParams">) {
  const sku = (await searchParams).sku;
  const q = typeof sku === "string" ? await installmentQuote(sku) : null;
  if (!q) {
    return (
      <div className="space-y-3 rounded-xl border bg-card p-4 text-sm sm:p-6">
        <p>ShopNow hỗ trợ trả góp qua công ty tài chính: duyệt hồ sơ nhanh, chỉ cần CCCD, lãi suất 0% cho kỳ hạn ngắn.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Chọn sản phẩm và bấm <strong>“Mua trả góp”</strong> trên trang sản phẩm.</li>
          <li>Chọn mức trả trước, kỳ hạn và để lại số điện thoại.</li>
          <li>Nhân viên gọi lại tư vấn và hoàn tất hồ sơ, sau đó giao hàng.</li>
        </ol>
        <Link href="/" className="text-primary underline">Chọn sản phẩm</Link>
      </div>
    );
  }
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <Link href={`/san-pham/${q.variant.slug}`} className="flex items-center gap-3">
        <ProductImage src={q.variant.image} alt="" sizes="64px" className="size-16" />
        <span><span className="block font-semibold">{q.variant.name}</span><span className="text-sale font-bold">{formatVND(q.variant.price)}</span></span>
      </Link>
      <InstallmentForm variantId={q.variant.id} price={q.variant.price} terms={q.terms} />
    </div>
  );
}
