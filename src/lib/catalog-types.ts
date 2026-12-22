/** Kiểu dữ liệu sản phẩm/danh mục dùng chung giữa server và client */
import type { ProductTag, SpecType } from "./constants";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  imageUrl: string | null;
  children: CategoryNode[];
};

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  brandName: string;
  imageUrl: string | null;
  price: number;
  compareAtPrice: number | null;
  /** Giá thấp nhất khác giá cao nhất → hiện "từ" */
  hasPriceRange: boolean;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  tags: ProductTag[];
  inStock: boolean;
  /** 2–3 thông số nổi bật, vd ["8GB", "6.1 inch"] */
  highlights: string[];
};

export type ProductOptionView = {
  id: string;
  name: string;
  values: { id: string; value: string; colorHex: string | null }[];
};

export type ProductVariantView = {
  id: string;
  sku: string;
  name: string;
  optionValueIds: string[];
  price: number;
  compareAtPrice: number | null;
  available: number;
  imageUrl: string | null;
  isDefault: boolean;
  /** Flash sale đang chạy cho biến thể này */
  flashSale: { salePrice: number; basePrice: number; endsAt: Date; remaining: number; name: string } | null;
};

export type SpecGroupView = {
  name: string;
  items: { key: string; label: string; value: string }[];
};

export type ProductDetail = {
  /** Sản phẩm đặt trước (chưa có hàng) */
  preorder: { eta: Date | null; depositType: string | null; depositValue: number | null } | null;
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  brand: { name: string; slug: string };
  breadcrumb: { name: string; slug: string }[];
  categoryId: string;
  images: { url: string; alt: string | null }[];
  options: ProductOptionView[];
  variants: ProductVariantView[];
  specs: SpecGroupView[];
  tags: ProductTag[];
  warrantyMonths: number;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  metaTitle: string | null;
  metaDescription: string | null;
};

export type FilterOption = { value: string; label: string; count: number };

export type FilterGroup =
  | { kind: "brand"; key: "brand"; label: string; options: FilterOption[] }
  | { kind: "spec"; key: string; label: string; specType: SpecType; unit: string | null; options: FilterOption[] }
  | { kind: "option"; key: string; label: string; options: FilterOption[] };

export type CategoryFilters = {
  groups: FilterGroup[];
  priceRange: { min: number; max: number };
};

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
