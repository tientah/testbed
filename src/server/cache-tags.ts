/** Tag cache dùng với `cacheTag()` / `revalidateTag()` — admin sửa dữ liệu thì xóa tag tương ứng. */
export const CACHE_TAGS = {
  categories: "categories",
  brands: "brands",
  settings: "settings",
  pages: "pages",
  products: "products",
  banners: "banners",
  /** Flash sale / combo: ảnh hưởng giá hiển thị */
  promotions: "promotions",
  reviews: "reviews",
} as const;

/**
 * Xóa cache storefront sau khi admin sửa dữ liệu (lộ trình 3.14).
 * `expire: 0`: lượt xem kế tiếp lấy dữ liệu mới ngay — admin sửa xong mở cửa hàng là thấy.
 * Chỉ gọi trong route handler / server action. Trong test (ngoài Next) là no-op.
 */
export async function invalidate(...tags: (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS][]) {
  const { revalidateTag } = await import("next/cache");
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
