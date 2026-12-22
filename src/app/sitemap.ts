import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/env";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

/** /sitemap.xml — trang chủ, danh mục, thương hiệu, sản phẩm đang bán, trang tĩnh */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories, CACHE_TAGS.pages);
  cacheLife("hours");
  const base = env.APP_URL.replace(/\/$/, "");
  const [products, categories, brands, pages] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIVE", deletedAt: null }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.brand.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
  ]);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...categories.map((c) => ({ url: `${base}/danh-muc/${c.slug}`, lastModified: c.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ...brands.map((b) => ({ url: `${base}/thuong-hieu/${b.slug}`, lastModified: b.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...products.map((p) => ({ url: `${base}/san-pham/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "daily" as const, priority: 0.9 })),
    ...pages.map((p) => ({ url: `${base}/trang/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.3 })),
    { url: `${base}/lien-he`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/tra-gop`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
