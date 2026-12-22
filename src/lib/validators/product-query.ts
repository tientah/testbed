/**
 * Đọc bộ lọc / sắp xếp / phân trang từ query string — docs/05-api.md mục 1.4.
 *   ?brand=apple,samsung&minPrice=10000000&maxPrice=30000000&rating=4&inStock=1&onSale=1
 *   &spec.ram=8,16&spec.screen_size=13-15.6&opt.dung-luong=256GB&sort=price_asc&page=2
 */
import { z } from "zod";
import { LIMITS } from "@/lib/constants";

export const SORT_OPTIONS = [
  { value: "bestseller", label: "Bán chạy" },
  { value: "newest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
  { value: "rating", label: "Đánh giá cao" },
] as const;
export type ProductSort = (typeof SORT_OPTIONS)[number]["value"];
const SORT_VALUES = SORT_OPTIONS.map((s) => s.value) as [ProductSort, ...ProductSort[]];

export type SpecFilter = { key: string; values: string[]; range?: { min?: number; max?: number } };

export type ProductQuery = {
  q?: string;
  brands: string[];
  minPrice?: number;
  maxPrice?: number;
  rating?: number;
  inStock: boolean;
  onSale: boolean;
  specs: SpecFilter[];
  /** Lọc theo trục biến thể, khóa = slug tên trục (vd "dung-luong") */
  options: { key: string; values: string[] }[];
  sort: ProductSort;
  page: number;
  pageSize: number;
};

const list = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

const intOrUndef = (v: string | undefined) => {
  if (v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
};

const flag = (v: string | undefined) => v === "1" || v === "true";

type SearchParamsInput = Record<string, string | string[] | undefined> | URLSearchParams;

function toRecord(input: SearchParamsInput): Record<string, string | undefined> {
  if (input instanceof URLSearchParams) return Object.fromEntries(input);
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
}

/** Không bao giờ ném lỗi: giá trị sai bị bỏ qua (URL do người dùng tự sửa) */
export function parseProductQuery(input: SearchParamsInput, defaults?: { pageSize?: number }): ProductQuery {
  const p = toRecord(input);
  const specs: SpecFilter[] = [];
  const options: ProductQuery["options"] = [];

  for (const [k, raw] of Object.entries(p)) {
    if (!raw) continue;
    if (k.startsWith("spec.")) {
      const key = k.slice(5);
      if (!/^[a-z0-9_]{1,40}$/.test(key)) continue;
      const range = raw.match(/^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/);
      if (range && (range[1] || range[2])) {
        specs.push({ key, values: [], range: { min: range[1] ? Number(range[1]) : undefined, max: range[2] ? Number(range[2]) : undefined } });
      } else {
        specs.push({ key, values: list(raw) });
      }
    } else if (k.startsWith("opt.")) {
      const key = k.slice(4);
      if (/^[a-z0-9-]{1,40}$/.test(key)) options.push({ key, values: list(raw) });
    }
  }

  const sort = z.enum(SORT_VALUES).catch("bestseller").parse(p.sort);
  const page = Math.max(1, Math.min(1000, intOrUndef(p.page) ?? 1));
  const pageSize = Math.max(1, Math.min(LIMITS.maxPageSize, intOrUndef(p.pageSize) ?? defaults?.pageSize ?? LIMITS.productPageSize));
  const rating = intOrUndef(p.rating);

  return {
    q: p.q?.trim().slice(0, 100) || undefined,
    brands: list(p.brand),
    minPrice: intOrUndef(p.minPrice),
    maxPrice: intOrUndef(p.maxPrice),
    rating: rating && rating >= 1 && rating <= 5 ? rating : undefined,
    inStock: flag(p.inStock),
    onSale: flag(p.onSale),
    specs,
    options,
    sort,
    page,
    pageSize,
  };
}

/** Số bộ lọc đang bật (hiện trên nút "Bộ lọc (n)" ở mobile) */
export function countActiveFilters(q: ProductQuery): number {
  return (
    q.brands.length +
    (q.minPrice !== undefined || q.maxPrice !== undefined ? 1 : 0) +
    (q.rating ? 1 : 0) +
    (q.inStock ? 1 : 0) +
    (q.onSale ? 1 : 0) +
    q.specs.reduce((n, s) => n + (s.range ? 1 : s.values.length), 0) +
    q.options.reduce((n, o) => n + o.values.length, 0)
  );
}
