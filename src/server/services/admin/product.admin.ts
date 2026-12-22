/** Admin: sản phẩm (AD-10, AD-11). */
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { LIMITS, type ProductStatus, type ProductTag } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { buildSearchText, normalizeSearch } from "@/lib/text";
import type { ProductInputParsed } from "@/lib/validators/admin-product";
import { audit, type Actor } from "@/server/audit";
import { db, type TxClient } from "@/server/db";
import { sanitizeRichText } from "@/server/sanitize";
import { getSetting } from "../settings.service";
import { assertSlugFree } from "./catalog.admin";

export type AdminProductQuery = {
  q?: string;
  categoryId?: string;
  brandId?: string;
  status?: string;
  stock?: "low" | "out";
  page?: number;
  pageSize?: number;
};

async function subtreeIds(categoryId: string): Promise<string[]> {
  const all = await db.category.findMany({ where: { deletedAt: null }, select: { id: true, parentId: true } });
  const out = [categoryId];
  for (let i = 0; i < out.length; i++) for (const c of all) if (c.parentId === out[i]) out.push(c.id);
  return out;
}

export async function listAdminProducts(q: AdminProductQuery) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(LIMITS.maxPageSize, q.pageSize ?? 20);
  const and: Prisma.ProductWhereInput[] = [{ deletedAt: null }];
  if (q.q) for (const w of normalizeSearch(q.q).split(" ").filter(Boolean)) and.push({ searchText: { contains: w } });
  if (q.categoryId) and.push({ categoryId: { in: await subtreeIds(q.categoryId) } });
  if (q.brandId) and.push({ brandId: q.brandId });
  if (q.status) and.push({ status: q.status });
  if (q.stock) {
    const { lowStockThreshold } = await getSetting("inventory");
    const rows = await db.$queryRaw<{ productId: string }[]>`
      SELECT DISTINCT productId FROM ProductVariant WHERE isActive = 1 AND
      ${q.stock === "out" ? 0 : 1} = 1 AND (stock - reserved) <= COALESCE(lowStockThreshold, ${lowStockThreshold})
      UNION SELECT DISTINCT productId FROM ProductVariant WHERE isActive = 1 AND ${q.stock === "out" ? 1 : 0} = 1 AND (stock - reserved) <= 0`;
    and.push({ id: { in: rows.map((r) => r.productId) } });
  }
  const where = { AND: and };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        tags: true,
        isFeatured: true,
        minPrice: true,
        maxPrice: true,
        soldCount: true,
        trackSerial: true,
        updatedAt: true,
        category: { select: { name: true } },
        brand: { select: { name: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } },
        variants: { select: { stock: true, reserved: true, isActive: true } },
      },
    }),
  ]);
  return {
    items: rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status as ProductStatus,
      tags: JSON.parse(p.tags) as ProductTag[],
      isFeatured: p.isFeatured,
      minPrice: p.minPrice,
      maxPrice: p.maxPrice,
      soldCount: p.soldCount,
      trackSerial: p.trackSerial,
      updatedAt: p.updatedAt.toISOString(),
      categoryName: p.category.name,
      brandName: p.brand.name,
      imageUrl: p.images[0]?.url ?? null,
      variantCount: p.variants.length,
      stock: p.variants.reduce((n, v) => n + v.stock, 0),
      available: p.variants.filter((v) => v.isActive).reduce((n, v) => n + Math.max(0, v.stock - v.reserved), 0),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Dữ liệu cho form sửa sản phẩm (khớp ProductInput + thông tin chỉ đọc) */
export async function getProductForEdit(id: string) {
  const p = await db.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      options: { orderBy: { sortOrder: "asc" }, include: { values: { orderBy: { sortOrder: "asc" } } } },
      variants: { orderBy: { createdAt: "asc" }, include: { optionValues: { include: { optionValue: true } } } },
      specValues: { include: { spec: { select: { type: true } } } },
    },
  });
  if (!p) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm");
  const optionIndex = new Map(p.options.map((o, i) => [o.id, i]));
  return {
    id: p.id,
    input: {
      name: p.name,
      slug: p.slug,
      categoryId: p.categoryId,
      brandId: p.brandId,
      shortDescription: p.shortDescription,
      description: p.description,
      keywords: p.keywords,
      tags: JSON.parse(p.tags) as ProductTag[],
      status: p.status as ProductStatus,
      warrantyMonths: p.warrantyMonths,
      trackSerial: p.trackSerial,
      isFeatured: p.isFeatured,
      preorder: p.preorder,
      preorderEta: p.preorderEta ? p.preorderEta.toISOString().slice(0, 10) : null,
      preorderDepositType: (p.preorderDepositType as "PERCENT" | "FIXED" | null) ?? null,
      preorderDepositValue: p.preorderDepositValue,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
      options: p.options.map((o) => ({ name: o.name, values: o.values.map((v) => ({ value: v.value, colorHex: v.colorHex })) })),
      variants: p.variants.map((v) => {
        const vals: string[] = [];
        for (const ov of v.optionValues) vals[optionIndex.get(ov.optionValue.optionId) ?? 0] = ov.optionValue.value;
        return {
          id: v.id,
          optionValues: vals,
          sku: v.sku,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          costPrice: v.costPrice,
          initialStock: 0,
          lowStockThreshold: v.lowStockThreshold,
          imageUrl: v.imageUrl,
          isActive: v.isActive,
        };
      }),
      specs: Object.fromEntries(
        p.specValues.map((sv) => [
          sv.specId,
          sv.spec.type === "NUMBER" ? sv.valueNumber : sv.spec.type === "BOOLEAN" ? sv.valueText === "true" : sv.valueText,
        ]),
      ) as Record<string, string | number | boolean | null>,
    },
    stockByVariant: Object.fromEntries(p.variants.map((v) => [v.id, { stock: v.stock, reserved: v.reserved }])),
  };
}

/** Bộ thông số áp dụng cho danh mục (kế thừa từ danh mục gốc) */
export async function getSpecDefsForCategory(categoryId: string) {
  let cur = await db.category.findUnique({ where: { id: categoryId }, select: { id: true, parentId: true } });
  while (cur?.parentId) cur = await db.category.findUnique({ where: { id: cur.parentId }, select: { id: true, parentId: true } });
  if (!cur) return [];
  const groups = await db.specGroup.findMany({
    where: { categoryId: cur.id },
    orderBy: { sortOrder: "asc" },
    include: { specs: { orderBy: { sortOrder: "asc" } } },
  });
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    specs: g.specs.map((s) => ({ id: s.id, key: s.key, label: s.label, type: s.type, unit: s.unit, options: s.options ? (JSON.parse(s.options) as string[]) : [] })),
  }));
}

export async function saveProduct(id: string | null, input: ProductInputParsed, actor: Actor) {
  await assertSlugFree("product", input.slug, id ?? undefined);
  const [category, brand] = await Promise.all([
    db.category.findFirst({ where: { id: input.categoryId, deletedAt: null } }),
    db.brand.findFirst({ where: { id: input.brandId, deletedAt: null } }),
  ]);
  if (!category) throw new AppError("VALIDATION_ERROR", "Danh mục không tồn tại", { field: "categoryId" });
  if (!brand) throw new AppError("VALIDATION_ERROR", "Thương hiệu không tồn tại", { field: "brandId" });

  const existing = id ? await db.product.findFirst({ where: { id, deletedAt: null }, select: { name: true, status: true } }) : null;
  if (id && !existing) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm");
  const existingVariants = id ? await db.productVariant.findMany({ where: { productId: id } }) : [];
  const existingIds = new Set(existingVariants.map((v) => v.id));
  for (const v of input.variants) if (v.id && !existingIds.has(v.id)) throw new AppError("VALIDATION_ERROR", "Biến thể không thuộc sản phẩm này");

  // SKU duy nhất toàn hệ thống
  const dup = await db.productVariant.findFirst({
    where: { sku: { in: input.variants.map((v) => v.sku) }, ...(id ? { productId: { not: id } } : {}) },
    select: { sku: true },
  });
  if (dup) throw new AppError("CONFLICT", `SKU "${dup.sku}" đã được dùng ở sản phẩm khác`, { field: "variants" });

  if (input.trackSerial && input.variants.some((v) => !v.id && v.initialStock > 0)) {
    throw new AppError("VALIDATION_ERROR", "Sản phẩm quản lý serial/IMEI phải nhập kho bằng phiếu nhập (kèm serial), không nhập tồn ban đầu", { field: "variants" });
  }

  // Thông số: chỉ nhận thông số thuộc bộ của danh mục
  const defs = (await getSpecDefsForCategory(input.categoryId)).flatMap((g) => g.specs);
  const specRows: { specId: string; valueText: string | null; valueNumber: number | null }[] = [];
  for (const [specId, raw] of Object.entries(input.specs)) {
    if (raw === null || raw === "") continue;
    const def = defs.find((d) => d.id === specId);
    if (!def) continue;
    if (def.type === "NUMBER") {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
      if (!Number.isFinite(n)) throw new AppError("VALIDATION_ERROR", `"${def.label}" phải là số`, { field: `specs.${specId}` });
      specRows.push({ specId, valueText: null, valueNumber: n });
    } else if (def.type === "BOOLEAN") {
      specRows.push({ specId, valueText: raw === true || raw === "true" ? "true" : "false", valueNumber: null });
    } else {
      const s = String(raw).trim();
      if (def.type === "SELECT" && !def.options.includes(s)) throw new AppError("VALIDATION_ERROR", `"${def.label}" không có lựa chọn "${s}"`, { field: `specs.${specId}` });
      specRows.push({ specId, valueText: s, valueNumber: null });
    }
  }

  const active = input.variants.filter((v) => v.isActive);
  const prices = (active.length ? active : input.variants).map((v) => v.price);
  const fields = {
    name: input.name,
    slug: input.slug,
    categoryId: input.categoryId,
    brandId: input.brandId,
    shortDescription: input.shortDescription,
    description: input.description ? sanitizeRichText(input.description) : null,
    keywords: input.keywords,
    tags: JSON.stringify(input.tags),
    status: input.status,
    warrantyMonths: input.warrantyMonths,
    trackSerial: input.trackSerial,
    isFeatured: input.isFeatured,
    preorder: input.preorder,
    preorderEta: input.preorder && input.preorderEta ? new Date(`${input.preorderEta}T00:00:00+07:00`) : null,
    preorderDepositType: input.preorder ? (input.preorderDepositType ?? null) : null,
    preorderDepositValue: input.preorder ? (input.preorderDepositValue ?? null) : null,
    metaTitle: input.metaTitle,
    metaDescription: input.metaDescription,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    searchText: buildSearchText([input.name, brand.name, category.name, input.keywords, ...input.variants.map((v) => v.sku)]),
  };

  const productId = await db.$transaction(async (tx) => {
    const p = id ? await tx.product.update({ where: { id }, data: fields }) : await tx.product.create({ data: fields });

    // Ảnh: ghi lại toàn bộ, ảnh đầu tiên là ảnh đại diện
    await tx.productImage.deleteMany({ where: { productId: p.id } });
    if (input.images.length) {
      await tx.productImage.createMany({
        data: input.images.map((img, i) => ({ productId: p.id, url: img.url, alt: img.alt, sortOrder: i, isPrimary: i === 0 })),
      });
    }

    // Trục biến thể: tạo lại (xóa trục cũ sẽ xóa liên kết biến thể ↔ giá trị)
    await tx.productOption.deleteMany({ where: { productId: p.id } });
    const valueIds: Map<string, string>[] = [];
    for (const [oi, o] of input.options.entries()) {
      const opt = await tx.productOption.create({ data: { productId: p.id, name: o.name, sortOrder: oi } });
      const map = new Map<string, string>();
      for (const [vi, v] of o.values.entries()) {
        const ov = await tx.productOptionValue.create({ data: { optionId: opt.id, value: v.value, colorHex: v.colorHex ?? null, sortOrder: vi } });
        map.set(v.value, ov.id);
      }
      valueIds.push(map);
    }

    // Biến thể
    const keep = new Set<string>();
    const defaultIdx = Math.max(0, input.variants.findIndex((v) => v.isActive));
    for (const [i, v] of input.variants.entries()) {
      const name = v.optionValues.length ? v.optionValues.join(" / ") : "Mặc định";
      const data = {
        sku: v.sku,
        name,
        price: v.price,
        compareAtPrice: v.compareAtPrice ?? null,
        costPrice: v.costPrice ?? null,
        lowStockThreshold: v.lowStockThreshold ?? null,
        imageUrl: v.imageUrl ?? null,
        isActive: v.isActive,
        isDefault: i === defaultIdx,
      };
      let variantId: string;
      if (v.id) {
        variantId = (await tx.productVariant.update({ where: { id: v.id }, data })).id;
      } else {
        const created = await tx.productVariant.create({ data: { ...data, productId: p.id, stock: v.initialStock } });
        variantId = created.id;
        if (v.initialStock > 0) {
          await tx.stockMovement.create({
            data: { variantId, type: "ADJUSTMENT", quantity: v.initialStock, stockAfter: v.initialStock, refType: "INITIAL", refId: p.id, createdById: actor.id },
          });
        }
      }
      keep.add(variantId);
      if (v.optionValues.length) {
        await tx.variantOptionValue.createMany({ data: v.optionValues.map((val, oi) => ({ variantId, optionValueId: valueIds[oi].get(val)! })) });
      }
    }
    await removeVariants(tx, existingVariants.filter((v) => !keep.has(v.id)));

    // Thông số
    await tx.productSpecValue.deleteMany({ where: { productId: p.id } });
    if (specRows.length) await tx.productSpecValue.createMany({ data: specRows.map((r) => ({ ...r, productId: p.id })) });

    await audit(tx, actor, id ? "product.update" : "product.create", "Product", p.id, {
      before: existing ? { name: existing.name, status: existing.status } : undefined,
      after: { ...input, description: input.description ? `(${input.description.length} ký tự)` : null },
    });
    return p.id;
  });
  return { id: productId };
}

/** Biến thể bị bỏ khỏi form: xóa nếu chưa có lịch sử, ngược lại tắt (giữ dữ liệu đơn/kho) */
async function removeVariants(tx: TxClient, variants: { id: string; stock: number; reserved: number }[]) {
  for (const v of variants) {
    const [orders, moves, serials] = await Promise.all([
      tx.orderItem.count({ where: { variantId: v.id } }),
      tx.stockMovement.count({ where: { variantId: v.id } }),
      tx.serialNumber.count({ where: { variantId: v.id } }),
    ]);
    if (v.reserved > 0) throw new AppError("CONFLICT", "Có biến thể đang được giữ cho đơn chưa giao, không thể xóa");
    if (orders || moves || serials || v.stock > 0) await tx.productVariant.update({ where: { id: v.id }, data: { isActive: false, isDefault: false } });
    else await tx.productVariant.delete({ where: { id: v.id } });
  }
}

export async function deleteProducts(ids: string[], actor: Actor) {
  await db.$transaction(async (tx) => {
    for (const id of ids) {
      const p = await tx.product.findFirst({ where: { id, deletedAt: null }, include: { variants: { select: { reserved: true } } } });
      if (!p) continue;
      if (p.variants.some((v) => v.reserved > 0)) throw new AppError("CONFLICT", `"${p.name}" đang có đơn chưa giao, không thể xóa`);
      await tx.product.update({ where: { id }, data: { deletedAt: new Date(), status: "HIDDEN", slug: `${p.slug}--deleted-${Date.now()}` } });
      await tx.cartItem.deleteMany({ where: { variant: { productId: id } } });
      await audit(tx, actor, "product.delete", "Product", id, { before: { name: p.name, slug: p.slug } });
    }
  });
}

export async function bulkProducts(ids: string[], action: string, tag: ProductTag | undefined, actor: Actor) {
  if (action === "delete") return deleteProducts(ids, actor);
  await db.$transaction(async (tx) => {
    for (const id of ids) {
      const p = await tx.product.findFirst({ where: { id, deletedAt: null }, select: { tags: true, status: true, variants: { select: { isActive: true } } } });
      if (!p) continue;
      let data: Prisma.ProductUpdateInput = {};
      if (action === "show") {
        if (!p.variants.some((v) => v.isActive)) continue;
        data = { status: "ACTIVE" };
      } else if (action === "hide") data = { status: "HIDDEN" };
      else if (action === "feature") data = { isFeatured: true };
      else if (action === "unfeature") data = { isFeatured: false };
      else if (tag) {
        const tags = new Set(JSON.parse(p.tags) as string[]);
        if (action === "addTag") tags.add(tag);
        else tags.delete(tag);
        data = { tags: JSON.stringify([...tags]) };
      }
      await tx.product.update({ where: { id }, data });
    }
    await audit(tx, actor, `product.bulk_${action}`, "Product", ids[0], { after: { ids, tag } });
  });
}
