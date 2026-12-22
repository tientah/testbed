/**
 * Đọc sản phẩm cho storefront — FE-01, FE-10, FE-11, FE-12, FE-20.
 * Chỉ trả sản phẩm ACTIVE, chưa xóa, biến thể đang bật.
 */
import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import type {
  CategoryFilters,
  FilterGroup,
  Paginated,
  ProductCardData,
  ProductDetail,
  SpecGroupView,
} from "@/lib/catalog-types";
import { PRODUCT_TAGS, type ProductTag, type SpecType } from "@/lib/constants";
import { compareOptionValues, formatSpecValue } from "@/lib/format";
import { normalizeSearch, slugify } from "@/lib/text";
import type { ProductQuery } from "@/lib/validators/product-query";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";
import { activeFlashItems } from "./pricing-context";

// ───────────────────────── Thẻ sản phẩm ─────────────────────────

/** Thông số hiện trên thẻ sản phẩm (lấy tối đa 3, theo thứ tự này) */
const HIGHLIGHT_SPEC_KEYS = ["cpu", "ram", "storage", "screen_size", "case_material", "form_factor", "anc", "power", "connector"];

const cardSelect = {
  id: true,
  name: true,
  slug: true,
  tags: true,
  ratingAvg: true,
  ratingCount: true,
  soldCount: true,
  brand: { select: { name: true } },
  images: { select: { url: true }, orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
  variants: {
    where: { isActive: true },
    select: { price: true, compareAtPrice: true, stock: true, reserved: true },
  },
  options: {
    orderBy: { sortOrder: "asc" },
    take: 1,
    select: { name: true, values: { select: { value: true }, orderBy: { sortOrder: "asc" } } },
  },
  specValues: {
    where: { spec: { key: { in: HIGHLIGHT_SPEC_KEYS } } },
    select: { valueText: true, valueNumber: true, spec: { select: { key: true, type: true, unit: true } } },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export function parseTags(raw: string): ProductTag[] {
  try {
    const arr: unknown = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((t): t is ProductTag => (PRODUCT_TAGS.values as readonly string[]).includes(t)) : [];
  } catch {
    return [];
  }
}

function toCard(p: CardRow): ProductCardData | null {
  if (p.variants.length === 0) return null;
  const cheapest = p.variants.reduce((a, b) => (b.price < a.price ? b : a));
  const maxPrice = Math.max(...p.variants.map((v) => v.price));

  const highlights: string[] = [];
  const firstOption = p.options[0];
  if (firstOption && /dung lượng|kích thước/i.test(firstOption.name) && firstOption.values.length > 1) {
    highlights.push(firstOption.values.map((v) => v.value).join(" · "));
  }
  const specs = [...p.specValues].sort(
    (a, b) => HIGHLIGHT_SPEC_KEYS.indexOf(a.spec.key) - HIGHLIGHT_SPEC_KEYS.indexOf(b.spec.key),
  );
  for (const s of specs) {
    if (highlights.length >= 3) break;
    if (s.spec.type === "BOOLEAN") {
      if (s.valueText === "true" && s.spec.key === "anc") highlights.push("Chống ồn ANC");
      continue;
    }
    const label = formatSpecValue(s.spec.type, s.spec.unit, s.valueText, s.valueNumber);
    highlights.push(s.spec.key === "ram" ? `RAM ${label}` : s.spec.key === "storage" ? `SSD ${label}` : label);
  }

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    brandName: p.brand.name,
    imageUrl: p.images[0]?.url ?? null,
    price: cheapest.price,
    compareAtPrice: cheapest.compareAtPrice && cheapest.compareAtPrice > cheapest.price ? cheapest.compareAtPrice : null,
    hasPriceRange: maxPrice > cheapest.price,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    soldCount: p.soldCount,
    tags: parseTags(p.tags),
    inStock: p.variants.some((v) => v.stock - v.reserved > 0),
    highlights,
  };
}

const toCards = (rows: CardRow[]) => rows.map(toCard).filter((c): c is ProductCardData => c !== null);

const visibleProduct = { status: "ACTIVE", deletedAt: null } satisfies Prisma.ProductWhereInput;

// ───────────────────────── Danh mục ─────────────────────────

type CategoryRow = { id: string; parentId: string | null; name: string; slug: string };

async function loadActiveCategories(): Promise<CategoryRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.categories);
  cacheLife("hours");
  return db.category.findMany({
    where: { isActive: true, deletedAt: null },
    select: { id: true, parentId: true, name: true, slug: true },
  });
}

export type CategoryContext = {
  id: string;
  name: string;
  slug: string;
  rootId: string;
  /** Danh mục này và mọi danh mục con */
  subtreeIds: string[];
  /** Từ gốc tới danh mục này */
  breadcrumb: { name: string; slug: string }[];
  children: { name: string; slug: string }[];
};

export async function getCategoryContext(slug: string): Promise<CategoryContext | null> {
  const all = await loadActiveCategories();
  const byId = new Map(all.map((c) => [c.id, c]));
  const cat = all.find((c) => c.slug === slug);
  if (!cat) return null;

  const breadcrumb: CategoryRow[] = [];
  for (let c: CategoryRow | undefined = cat; c; c = c.parentId ? byId.get(c.parentId) : undefined) breadcrumb.unshift(c);
  // Danh mục cha bị tắt → coi như không tồn tại
  if (breadcrumb[0].parentId) return null;

  const subtreeIds: string[] = [];
  const stack = [cat.id];
  while (stack.length) {
    const id = stack.pop()!;
    subtreeIds.push(id);
    for (const c of all) if (c.parentId === id) stack.push(c.id);
  }

  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    rootId: breadcrumb[0].id,
    subtreeIds,
    breadcrumb: breadcrumb.map((c) => ({ name: c.name, slug: c.slug })),
    children: all.filter((c) => c.parentId === cat.id).map((c) => ({ name: c.name, slug: c.slug })),
  };
}

// ───────────────────────── Danh sách + lọc ─────────────────────────

export type ListScope = { categoryIds?: string[]; brandId?: string };

async function inStockProductIds(): Promise<string[]> {
  const rows = await db.$queryRaw<{ productId: string }[]>`
    SELECT DISTINCT productId FROM ProductVariant WHERE isActive = 1 AND stock - reserved > 0`;
  return rows.map((r) => r.productId);
}

/** slug(tên trục) → các tên trục thật, vd "dung-luong" → ["Dung lượng"] */
async function optionNamesBySlug(): Promise<Map<string, string[]>> {
  const rows = await db.productOption.findMany({ distinct: ["name"], select: { name: true } });
  const map = new Map<string, string[]>();
  for (const { name } of rows) map.set(slugify(name), [...(map.get(slugify(name)) ?? []), name]);
  return map;
}

export function searchWords(q: string): string[] {
  return normalizeSearch(q).split(" ").filter(Boolean).slice(0, 8);
}

async function buildWhere(query: ProductQuery, scope: ListScope): Promise<Prisma.ProductWhereInput> {
  const and: Prisma.ProductWhereInput[] = [visibleProduct, { variants: { some: { isActive: true } } }];

  if (scope.categoryIds) and.push({ categoryId: { in: scope.categoryIds } });
  if (scope.brandId) and.push({ brandId: scope.brandId });
  if (query.q) for (const w of searchWords(query.q)) and.push({ searchText: { contains: w } });
  if (query.brands.length) and.push({ brand: { slug: { in: query.brands } } });
  if (query.minPrice !== undefined) and.push({ minPrice: { gte: query.minPrice } });
  if (query.maxPrice !== undefined) and.push({ minPrice: { lte: query.maxPrice } });
  if (query.rating) and.push({ ratingAvg: { gte: query.rating } });
  if (query.onSale) and.push({ variants: { some: { isActive: true, compareAtPrice: { not: null } } } });
  if (query.inStock) and.push({ id: { in: await inStockProductIds() } });

  for (const s of query.specs) {
    if (s.range) {
      and.push({
        specValues: { some: { spec: { key: s.key }, valueNumber: { gte: s.range.min, lte: s.range.max } } },
      });
    } else if (s.values.length) {
      const nums = s.values.map(Number).filter(Number.isFinite);
      and.push({
        specValues: {
          some: {
            spec: { key: s.key },
            OR: [{ valueText: { in: s.values } }, ...(nums.length ? [{ valueNumber: { in: nums } }] : [])],
          },
        },
      });
    }
  }

  if (query.options.length) {
    const names = await optionNamesBySlug();
    for (const o of query.options) {
      if (!o.values.length) continue;
      and.push({
        variants: {
          some: {
            isActive: true,
            optionValues: {
              some: { optionValue: { value: { in: o.values }, option: { name: { in: names.get(o.key) ?? [] } } } },
            },
          },
        },
      });
    }
  }

  return { AND: and };
}

const ORDER_BY: Record<ProductQuery["sort"], Prisma.ProductOrderByWithRelationInput[]> = {
  bestseller: [{ soldCount: "desc" }, { id: "asc" }],
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  price_asc: [{ minPrice: "asc" }, { id: "asc" }],
  price_desc: [{ minPrice: "desc" }, { id: "asc" }],
  rating: [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { id: "asc" }],
};

export async function listProducts(query: ProductQuery, scope: ListScope = {}): Promise<Paginated<ProductCardData>> {
  const where = await buildWhere(query, scope);
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: ORDER_BY[query.sort],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: cardSelect,
    }),
  ]);
  return {
    items: toCards(rows),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function searchSuggestions(q: string, limit = 6) {
  const words = searchWords(q);
  if (!words.length || normalizeSearch(q).length < 2) return [];
  const rows = await db.product.findMany({
    where: { AND: [visibleProduct, ...words.map((w) => ({ searchText: { contains: w } }))] },
    orderBy: [{ soldCount: "desc" }],
    take: limit,
    select: cardSelect,
  });
  return toCards(rows).map((c) => ({ name: c.name, slug: c.slug, price: c.price, imageUrl: c.imageUrl }));
}

// ───────────────────────── Bộ lọc động ─────────────────────────

/** Bộ lọc khả dụng trong phạm vi (danh mục / thương hiệu / kết quả tìm kiếm) — số đếm theo toàn phạm vi */
export async function getFilters(scope: ListScope & { rootCategoryId?: string; q?: string }): Promise<CategoryFilters> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");

  const and: Prisma.ProductWhereInput[] = [visibleProduct];
  if (scope.categoryIds) and.push({ categoryId: { in: scope.categoryIds } });
  if (scope.brandId) and.push({ brandId: scope.brandId });
  if (scope.q) for (const w of searchWords(scope.q)) and.push({ searchText: { contains: w } });

  const [products, specDefs] = await Promise.all([
    db.product.findMany({
      where: { AND: and },
      select: {
        id: true,
        minPrice: true,
        maxPrice: true,
        brand: { select: { slug: true, name: true } },
        specValues: { where: { spec: { filterable: true } }, select: { specId: true, valueText: true, valueNumber: true } },
        options: { select: { name: true, values: { select: { value: true } } } },
      },
    }),
    scope.rootCategoryId
      ? db.specDefinition.findMany({
          where: { filterable: true, group: { categoryId: scope.rootCategoryId } },
          orderBy: [{ group: { sortOrder: "asc" } }, { sortOrder: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const groups: FilterGroup[] = [];

  // Thương hiệu
  const brandCount = new Map<string, { label: string; count: number }>();
  for (const p of products) {
    const cur = brandCount.get(p.brand.slug) ?? { label: p.brand.name, count: 0 };
    cur.count++;
    brandCount.set(p.brand.slug, cur);
  }
  if (brandCount.size > 1 && !scope.brandId) {
    groups.push({
      kind: "brand",
      key: "brand",
      label: "Thương hiệu",
      options: [...brandCount].map(([value, v]) => ({ value, ...v })).sort((a, b) => a.label.localeCompare(b.label, "vi")),
    });
  }

  // Trục biến thể (Dung lượng, Màu, Kích thước…)
  const optionMap = new Map<string, { label: string; counts: Map<string, number> }>();
  for (const p of products) {
    for (const o of p.options) {
      const key = slugify(o.name);
      const entry = optionMap.get(key) ?? { label: o.name, counts: new Map() };
      for (const value of new Set(o.values.map((v) => v.value))) entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
      optionMap.set(key, entry);
    }
  }
  const optionGroups = [...optionMap]
    .filter(([, g]) => g.counts.size > 1 && g.counts.size <= 40)
    .map(([key, g]) => ({
      kind: "option" as const,
      key,
      label: g.label,
      options: [...g.counts].map(([value, count]) => ({ value, label: value, count })).sort((a, b) => compareOptionValues(a.value, b.value)),
    }))
    // "Màu" để cuối
    .sort((a, b) => Number(a.key === "mau") - Number(b.key === "mau"));

  // Thông số filterable
  for (const def of specDefs) {
    const counts = new Map<string, { label: string; count: number; sort: number }>();
    for (const p of products) {
      const v = p.specValues.find((sv) => sv.specId === def.id);
      if (!v) continue;
      const value = def.type === "NUMBER" ? String(v.valueNumber) : (v.valueText ?? "");
      const cur = counts.get(value) ?? {
        label: formatSpecValue(def.type, def.unit, v.valueText, v.valueNumber),
        count: 0,
        sort: def.type === "NUMBER" ? (v.valueNumber ?? 0) : 0,
      };
      cur.count++;
      counts.set(value, cur);
    }
    if (counts.size < 2) continue;
    const order: string[] = def.options ? JSON.parse(def.options) : [];
    groups.push({
      kind: "spec",
      key: def.key,
      label: def.label,
      specType: def.type as SpecType,
      unit: def.unit,
      options: [...counts]
        .map(([value, v]) => ({ value, label: v.label, count: v.count, sort: v.sort }))
        .sort((a, b) =>
          def.type === "NUMBER"
            ? a.sort - b.sort
            : def.type === "SELECT"
              ? order.indexOf(a.value) - order.indexOf(b.value)
              : a.label.localeCompare(b.label, "vi"),
        )
        .map(({ value, label, count }) => ({ value, label, count })),
    });
  }

  groups.splice(groups[0]?.kind === "brand" ? 1 : 0, 0, ...optionGroups.filter((g) => g.key !== "mau"));
  groups.push(...optionGroups.filter((g) => g.key === "mau"));

  return {
    groups,
    priceRange: {
      min: products.length ? Math.min(...products.map((p) => p.minPrice)) : 0,
      max: products.length ? Math.max(...products.map((p) => p.maxPrice)) : 0,
    },
  };
}

// ───────────────────────── Chi tiết ─────────────────────────

export async function getProductDetail(slug: string): Promise<ProductDetail | null> {
  const p = await db.product.findFirst({
    where: { slug, ...visibleProduct },
    include: {
      brand: { select: { name: true, slug: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], select: { url: true, alt: true } },
      options: {
        orderBy: { sortOrder: "asc" },
        include: { values: { orderBy: { sortOrder: "asc" } } },
      },
      variants: {
        where: { isActive: true },
        orderBy: [{ price: "asc" }],
        include: { optionValues: { select: { optionValueId: true } } },
      },
      specValues: {
        include: { spec: { include: { group: { select: { name: true, sortOrder: true } } } } },
      },
    },
  });
  if (!p || p.variants.length === 0) return null;

  const all = await loadActiveCategories();
  const byId = new Map(all.map((c) => [c.id, c]));
  const breadcrumb: { name: string; slug: string }[] = [];
  for (let c = byId.get(p.categoryId); c; c = c.parentId ? byId.get(c.parentId) : undefined) {
    breadcrumb.unshift({ name: c.name, slug: c.slug });
  }

  const groups = new Map<string, { sort: number; items: { sort: number; key: string; label: string; value: string }[] }>();
  for (const sv of p.specValues) {
    const g = groups.get(sv.spec.group.name) ?? { sort: sv.spec.group.sortOrder, items: [] };
    g.items.push({
      sort: sv.spec.sortOrder,
      key: sv.spec.key,
      label: sv.spec.label,
      value: formatSpecValue(sv.spec.type, sv.spec.unit, sv.valueText, sv.valueNumber),
    });
    groups.set(sv.spec.group.name, g);
  }
  const specs: SpecGroupView[] = [...groups]
    .sort((a, b) => a[1].sort - b[1].sort)
    .map(([name, g]) => ({ name, items: g.items.sort((a, b) => a.sort - b.sort).map(({ key, label, value }) => ({ key, label, value })) }));

  await io(); // giá flash sale phụ thuộc thời điểm hiện tại
  const flash = await activeFlashItems(p.variants.map((v) => v.id));
  return {
    preorder: p.preorder ? { eta: p.preorderEta, depositType: p.preorderDepositType, depositValue: p.preorderDepositValue } : null,
    id: p.id,
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription,
    description: p.description,
    brand: p.brand,
    breadcrumb,
    categoryId: p.categoryId,
    images: p.images,
    options: p.options.map((o) => ({
      id: o.id,
      name: o.name,
      values: o.values.map((v) => ({ id: v.id, value: v.value, colorHex: v.colorHex })),
    })),
    variants: p.variants.map((v) => {
      const f = flash.get(v.id);
      return {
        id: v.id,
        sku: v.sku,
        name: v.name,
        optionValueIds: v.optionValues.map((ov) => ov.optionValueId),
        price: f ? f.salePrice : v.price,
        compareAtPrice: f ? Math.max(v.price, v.compareAtPrice ?? 0) : v.compareAtPrice && v.compareAtPrice > v.price ? v.compareAtPrice : null,
        available: Math.max(0, v.stock - v.reserved),
        imageUrl: v.imageUrl,
        isDefault: v.isDefault,
        flashSale: f ? { salePrice: f.salePrice, basePrice: v.price, endsAt: f.endsAt, remaining: f.remaining, name: f.flashSaleName } : null,
      };
    }),
    specs,
    tags: parseTags(p.tags),
    warrantyMonths: p.warrantyMonths,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    soldCount: p.soldCount,
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
  };
}

export async function getRelatedProducts(productId: string, categoryId: string, limit = 8): Promise<ProductCardData[]> {
  const rows = await db.product.findMany({
    where: { ...visibleProduct, categoryId, id: { not: productId } },
    orderBy: [{ soldCount: "desc" }],
    take: limit,
    select: cardSelect,
  });
  return toCards(rows);
}

/** Giữ đúng thứ tự `ids` (dùng cho "Đã xem gần đây") */
export async function getProductCardsByIds(ids: string[]): Promise<ProductCardData[]> {
  if (!ids.length) return [];
  const rows = await db.product.findMany({ where: { ...visibleProduct, id: { in: ids } }, select: cardSelect });
  const cards = new Map(toCards(rows).map((c) => [c.id, c]));
  return ids.map((id) => cards.get(id)).filter((c): c is ProductCardData => !!c);
}

// ───────────────────────── Trang chủ ─────────────────────────

export type HomeSection = { title: string; href: string; items: ProductCardData[] };

export async function getHomeSections(): Promise<{ featured: ProductCardData[]; sections: HomeSection[] }> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");

  const all = await loadActiveCategories();
  const roots = all.filter((c) => !c.parentId);
  const subtree = (rootId: string) => [rootId, ...all.filter((c) => c.parentId === rootId).map((c) => c.id)];

  const [featured, newest, ...perCategory] = await Promise.all([
    db.product.findMany({ where: { ...visibleProduct, isFeatured: true }, orderBy: { soldCount: "desc" }, take: 10, select: cardSelect }),
    db.product.findMany({ where: visibleProduct, orderBy: { createdAt: "desc" }, take: 10, select: cardSelect }),
    ...roots.map((r) =>
      db.product.findMany({
        where: { ...visibleProduct, categoryId: { in: subtree(r.id) } },
        orderBy: { soldCount: "desc" },
        take: 10,
        select: cardSelect,
      }),
    ),
  ]);

  // Giữ thứ tự danh mục như menu
  const rootOrder = await db.category.findMany({
    where: { id: { in: roots.map((r) => r.id) } },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  const sections: HomeSection[] = [{ title: "Hàng mới về", href: "/tim-kiem?sort=newest", items: toCards(newest) }];
  for (const { id } of rootOrder) {
    const idx = roots.findIndex((r) => r.id === id);
    const items = toCards(perCategory[idx]);
    if (items.length) sections.push({ title: `${roots[idx].name} bán chạy`, href: `/danh-muc/${roots[idx].slug}`, items });
  }

  return { featured: toCards(featured), sections };
}

// ───────────────────────── So sánh (FE-24) ─────────────────────────

export async function getCompareProducts(ids: string[]) {
  const rows = await db.product.findMany({ where: { id: { in: ids.slice(0, 4) }, ...visibleProduct }, select: { id: true, slug: true } });
  const details = (await Promise.all(ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean).map((r) => getProductDetail(r!.slug)))).filter((d): d is ProductDetail => !!d);
  // Hợp các nhóm/thông số theo thứ tự xuất hiện
  const groups: { name: string; rows: { key: string; label: string }[] }[] = [];
  for (const d of details) {
    for (const g of d.specs) {
      let grp = groups.find((x) => x.name === g.name);
      if (!grp) groups.push((grp = { name: g.name, rows: [] }));
      for (const it of g.items) if (!grp.rows.some((r) => r.key === it.key)) grp.rows.push({ key: it.key, label: it.label });
    }
  }
  const valueOf = (d: ProductDetail, key: string) => d.specs.flatMap((g) => g.items).find((i) => i.key === key)?.value ?? "—";
  return {
    products: details.map((d) => ({
      id: d.id,
      name: d.name,
      slug: d.slug,
      image: d.images[0]?.url ?? null,
      minPrice: Math.min(...d.variants.map((v) => v.price)),
      ratingAvg: d.ratingAvg,
      ratingCount: d.ratingCount,
      warrantyMonths: d.warrantyMonths,
      brand: d.brand.name,
      inStock: d.variants.some((v) => v.available > 0),
    })),
    groups: groups.map((g) => ({ name: g.name, rows: g.rows.map((r) => ({ ...r, values: details.map((d) => valueOf(d, r.key)) })) })),
  };
}
