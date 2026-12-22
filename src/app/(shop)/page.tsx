import Link from "next/link";
import { BadgeCheck, RefreshCcw, ShieldCheck, Truck } from "lucide-react";
import { CategoryIcon } from "@/components/common/CategoryIcon";
import { ProductRow } from "@/components/shop/ProductRow";
import { RecentlyViewed } from "@/components/shop/product/RecentlyViewed";
import { Button } from "@/components/ui/button";
import { getActiveBrands } from "@/server/services/brand.service";
import { getCategoryTree } from "@/server/services/category.service";
import { getHomeSections } from "@/server/services/product.service";
import { getBanners } from "@/server/services/banner.service";
import { BannerSlider, StaticBanner } from "@/components/shop/BannerSlider";
import { FlashSaleSection } from "@/components/shop/FlashSaleSection";
import { getHomeFlashSale } from "@/server/services/promotion.service";

const COMMITMENTS = [
  { icon: BadgeCheck, title: "Hàng chính hãng", text: "100% sản phẩm chính hãng" },
  { icon: ShieldCheck, title: "Bảo hành tận tâm", text: "Tra cứu bảo hành bằng IMEI" },
  { icon: RefreshCcw, title: "Đổi trả 7 ngày", text: "Lỗi do nhà sản xuất" },
  { icon: Truck, title: "Miễn phí giao hàng", text: "Đơn từ 500.000₫" },
];

export default async function HomePage() {
  const [categories, brands, home, slider, side, flash] = await Promise.all([
    getCategoryTree(),
    getActiveBrands(),
    getHomeSections(),
    getBanners("HOME_SLIDER"),
    getBanners("HOME_SIDE"),
    getHomeFlashSale(),
  ]);

  return (
    <div className="container-page space-y-10 py-6">
      {slider.length > 0 ? (
        <div className={side.length ? "grid gap-3 lg:grid-cols-[2fr_1fr]" : ""}>
          <BannerSlider banners={slider} />
          {side.length > 0 && (
            <div className="hidden gap-3 lg:grid lg:grid-rows-2">
              {side.slice(0, 2).map((b) => <StaticBanner key={b.id} b={b} />)}
            </div>
          )}
        </div>
      ) : (
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-blue-500 px-6 py-12 text-primary-foreground sm:px-12 sm:py-16">
        <p className="mb-2 text-sm font-medium tracking-wide uppercase opacity-80">Công nghệ chính hãng</p>
        <h1 className="max-w-xl text-3xl font-bold sm:text-4xl">Điện thoại, laptop, phụ kiện — giá tốt mỗi ngày</h1>
        <p className="mt-3 max-w-lg opacity-90">Trả góp 0%, giao nhanh 2 giờ nội thành, bảo hành chính hãng.</p>
        <Button asChild size="lg" variant="secondary" className="mt-6">
          <Link href="/danh-muc/dien-thoai">Mua ngay</Link>
        </Button>
      </section>
      )}

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className="mb-4 text-xl font-bold">
          Danh mục nổi bật
        </h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                href={`/danh-muc/${c.slug}`}
                className="flex flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center text-sm font-medium transition hover:border-primary hover:text-primary"
              >
                <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                  <CategoryIcon name={c.icon} className="size-6" />
                </span>
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {flash && <FlashSaleSection sale={flash} />}
      <ProductRow title="Sản phẩm nổi bật" products={home.featured} />
      {home.sections.map((sec) => (
        <ProductRow key={sec.title} title={sec.title} href={sec.href} products={sec.items} />
      ))}
      <RecentlyViewed />

      <section aria-labelledby="home-brands">
        <h2 id="home-brands" className="mb-4 text-xl font-bold">
          Thương hiệu
        </h2>
        <ul className="flex flex-wrap gap-2">
          {brands.map((b) => (
            <li key={b.id}>
              <Link
                href={`/thuong-hieu/${b.slug}`}
                className="inline-block rounded-full border bg-card px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary"
              >
                {b.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-2xl bg-surface p-4 sm:p-6 lg:grid-cols-4">
        {COMMITMENTS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3">
            <Icon className="size-8 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
