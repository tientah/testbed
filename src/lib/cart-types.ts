/** Dữ liệu giỏ hàng — dùng chung giữa cart.service (server) và giao diện */
import type { PricingResult } from "@/lib/pricing";

export type CartItemIssue = "OUT_OF_STOCK" | "UNAVAILABLE" | "QTY_REDUCED" | "PRICE_CHANGED";

export type CartItemView = {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantName: string;
  sku: string;
  imageUrl: string | null;
  price: number;
  compareAtPrice: number | null;
  quantity: number;
  maxQuantity: number;
  available: number;
  selected: boolean;
  purchasable: boolean;
  issue: CartItemIssue | null;
  previousPrice: number | null;
  warrantyMonths: number;
  categoryId: string;
  /** Sản phẩm đặt trước (chưa có hàng) */
  preorder: { eta: Date | null; depositType: string | null; depositValue: number | null } | null;
  /** Đang hưởng giá flash sale */
  isSale: boolean;
};

export type CartView = {
  items: CartItemView[];
  summary: PricingResult;
  selectedCount: number;
  /** Có sản phẩm đặt trước trong phần được chọn. valid=false nếu chọn kèm sản phẩm khác (đơn đặt trước chỉ 1 sản phẩm) */
  preorder: { valid: boolean; eta: Date | null; deposit: number } | null;
  totalQuantity: number;
  maxQtyPerVariant: number;
};
