/** Admin: danh mục (AD-12), thương hiệu (AD-14), bộ thông số (AD-13). */
import "server-only";
import type { z } from "zod";
import { AppError } from "@/lib/errors";
import type { brandInputSchema, categoryInputSchema, specGroupInputSchema, specInputSchema } from "@/lib/validators/admin-catalog";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

const MAX_DEPTH = 3;

// ───────── Danh mục ─────────

export type AdminCategory = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  icon: string | null;
  isActive: boolean;
  sortOrder: number;
  metaTitle: string | null;
  metaDescription: string | null;
  productCount: number;
  depth: number;
};

/** Danh sách phẳng theo thứ tự cây (cha trước, con sau) kèm độ sâu */
export async function listAdminCategories(): Promise<AdminCategory[]> {
  const rows = await db.category.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: { deletedAt: null } } } } },
  });
  const out: AdminCategory[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const c of rows.filter((r) => r.parentId === parentId)) {
      const { _count, createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = c;
      out.push({ ...rest, productCount: _count.products, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

async function depthOf(id: string | null): Promise<number> {
  let depth = 0;
  for (let cur = id; cur; depth++) {
    const c = await db.category.findUnique({ where: { id: cur }, select: { parentId: true } });
    if (!c) throw new AppError("VALIDATION_ERROR", "Danh mục cha không tồn tại", { field: "parentId" });
    cur = c.parentId;
  }
  return depth;
}

async function assertSlugFree(model: "category" | "brand" | "product", slug: string, exceptId?: string) {
  const where = { slug, ...(exceptId ? { id: { not: exceptId } } : {}) };
  const exists =
    model === "category" ? await db.category.findFirst({ where }) : model === "brand" ? await db.brand.findFirst({ where }) : await db.product.findFirst({ where });
  if (exists) throw new AppError("CONFLICT", "Slug đã được dùng", { field: "slug" });
}
export { assertSlugFree };

export async function createCategory(input: z.output<typeof categoryInputSchema>, actor: Actor) {
  await assertSlugFree("category", input.slug);
  if ((await depthOf(input.parentId)) + 1 > MAX_DEPTH) throw new AppError("VALIDATION_ERROR", `Cây danh mục tối đa ${MAX_DEPTH} cấp`, { field: "parentId" });
  const last = await db.category.findFirst({ where: { parentId: input.parentId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  return db.$transaction(async (tx) => {
    const c = await tx.category.create({ data: { ...input, sortOrder: (last?.sortOrder ?? 0) + 1 } });
    await audit(tx, actor, "category.create", "Category", c.id, { after: input });
    return c;
  });
}

export async function updateCategory(id: string, input: z.output<typeof categoryInputSchema>, actor: Actor) {
  const before = await db.category.findUnique({ where: { id } });
  if (!before || before.deletedAt) throw new AppError("NOT_FOUND", "Không tìm thấy danh mục");
  await assertSlugFree("category", input.slug, id);
  if (input.parentId) {
    // Không cho chọn chính nó hoặc con cháu làm cha
    for (let cur: string | null = input.parentId; cur; ) {
      if (cur === id) throw new AppError("VALIDATION_ERROR", "Không thể chọn danh mục con làm danh mục cha", { field: "parentId" });
      cur = (await db.category.findUnique({ where: { id: cur }, select: { parentId: true } }))?.parentId ?? null;
    }
  }
  const subtreeDepth = await maxSubtreeDepth(id);
  if ((await depthOf(input.parentId)) + subtreeDepth > MAX_DEPTH) {
    throw new AppError("VALIDATION_ERROR", `Cây danh mục tối đa ${MAX_DEPTH} cấp`, { field: "parentId" });
  }
  return db.$transaction(async (tx) => {
    const c = await tx.category.update({ where: { id }, data: input });
    await audit(tx, actor, "category.update", "Category", id, { before, after: input });
    return c;
  });
}

async function maxSubtreeDepth(id: string): Promise<number> {
  const children = await db.category.findMany({ where: { parentId: id, deletedAt: null }, select: { id: true } });
  if (!children.length) return 1;
  return 1 + Math.max(...(await Promise.all(children.map((c) => maxSubtreeDepth(c.id)))));
}

export async function deleteCategory(id: string, actor: Actor) {
  const c = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { children: { where: { deletedAt: null } }, products: { where: { deletedAt: null } } } } },
  });
  if (!c || c.deletedAt) throw new AppError("NOT_FOUND", "Không tìm thấy danh mục");
  if (c._count.children) throw new AppError("CONFLICT", "Danh mục còn danh mục con, không thể xóa");
  if (c._count.products) throw new AppError("CONFLICT", `Danh mục còn ${c._count.products} sản phẩm, không thể xóa`);
  await db.$transaction(async (tx) => {
    // Xóa mềm + đổi slug để slug cũ dùng lại được
    await tx.category.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, slug: `${c.slug}--deleted-${Date.now()}` } });
    await audit(tx, actor, "category.delete", "Category", id, { before: c });
  });
}

/** Sắp xếp lại các danh mục cùng cha theo thứ tự ids */
export async function reorderCategories(ids: string[], actor: Actor) {
  const rows = await db.category.findMany({ where: { id: { in: ids } }, select: { parentId: true } });
  if (rows.length !== ids.length || new Set(rows.map((r) => r.parentId)).size > 1) {
    throw new AppError("VALIDATION_ERROR", "Chỉ sắp xếp được các danh mục cùng cấp");
  }
  await db.$transaction(async (tx) => {
    for (const [i, id] of ids.entries()) await tx.category.update({ where: { id }, data: { sortOrder: i + 1 } });
    await audit(tx, actor, "category.reorder", "Category", ids[0], { after: ids });
  });
}

// ───────── Thương hiệu ─────────

export async function listAdminBrands() {
  const rows = await db.brand.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: { where: { deletedAt: null } } } } },
  });
  return rows.map(({ _count, ...b }) => ({ ...b, productCount: _count.products }));
}

export async function saveBrand(id: string | null, input: z.output<typeof brandInputSchema>, actor: Actor) {
  await assertSlugFree("brand", input.slug, id ?? undefined);
  const dupName = await db.brand.findFirst({ where: { name: input.name, ...(id ? { id: { not: id } } : {}) } });
  if (dupName) throw new AppError("CONFLICT", "Tên thương hiệu đã tồn tại", { field: "name" });
  return db.$transaction(async (tx) => {
    if (!id) {
      const b = await tx.brand.create({ data: input });
      await audit(tx, actor, "brand.create", "Brand", b.id, { after: input });
      return b;
    }
    const before = await tx.brand.findUnique({ where: { id } });
    if (!before || before.deletedAt) throw new AppError("NOT_FOUND", "Không tìm thấy thương hiệu");
    const b = await tx.brand.update({ where: { id }, data: input });
    await audit(tx, actor, "brand.update", "Brand", id, { before, after: input });
    return b;
  });
}

export async function deleteBrand(id: string, actor: Actor) {
  const b = await db.brand.findUnique({ where: { id }, include: { _count: { select: { products: { where: { deletedAt: null } } } } } });
  if (!b || b.deletedAt) throw new AppError("NOT_FOUND", "Không tìm thấy thương hiệu");
  if (b._count.products) throw new AppError("CONFLICT", `Thương hiệu còn ${b._count.products} sản phẩm, không thể xóa`);
  await db.$transaction(async (tx) => {
    const tag = `--deleted-${Date.now()}`;
    await tx.brand.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, slug: b.slug + tag, name: b.name + tag } });
    await audit(tx, actor, "brand.delete", "Brand", id, { before: b });
  });
}

// ───────── Bộ thông số ─────────

export async function getSpecSchema(rootCategoryId: string) {
  const cat = await db.category.findUnique({ where: { id: rootCategoryId }, select: { id: true, name: true, parentId: true } });
  if (!cat) throw new AppError("NOT_FOUND", "Không tìm thấy danh mục");
  const groups = await db.specGroup.findMany({
    where: { categoryId: rootCategoryId },
    orderBy: { sortOrder: "asc" },
    include: { specs: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { values: true } } } } },
  });
  return {
    category: cat,
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      sortOrder: g.sortOrder,
      specs: g.specs.map(({ _count, options, ...s }) => ({ ...s, options: options ? (JSON.parse(options) as string[]) : [], usedBy: _count.values })),
    })),
  };
}

export async function createSpecGroup(categoryId: string, input: z.output<typeof specGroupInputSchema>, actor: Actor) {
  const cat = await db.category.findUnique({ where: { id: categoryId } });
  if (!cat || cat.parentId) throw new AppError("VALIDATION_ERROR", "Bộ thông số chỉ khai báo ở danh mục gốc (danh mục con kế thừa)");
  return db.$transaction(async (tx) => {
    const g = await tx.specGroup.create({ data: { categoryId, ...input } });
    await audit(tx, actor, "spec_group.create", "SpecGroup", g.id, { after: input });
    return g;
  });
}

export async function updateSpecGroup(id: string, input: z.output<typeof specGroupInputSchema>, actor: Actor) {
  return db.$transaction(async (tx) => {
    const g = await tx.specGroup.update({ where: { id }, data: input });
    await audit(tx, actor, "spec_group.update", "SpecGroup", id, { after: input });
    return g;
  });
}

export async function deleteSpecGroup(id: string, actor: Actor) {
  const used = await db.productSpecValue.count({ where: { spec: { groupId: id } } });
  if (used) throw new AppError("CONFLICT", `Nhóm đang có ${used} giá trị thông số của sản phẩm, hãy xóa từng thông số trước`);
  await db.$transaction(async (tx) => {
    await tx.specGroup.delete({ where: { id } });
    await audit(tx, actor, "spec_group.delete", "SpecGroup", id);
  });
}

async function assertSpecKeyUnique(groupId: string, key: string, exceptId?: string) {
  const g = await db.specGroup.findUnique({ where: { id: groupId }, select: { categoryId: true } });
  if (!g) throw new AppError("NOT_FOUND", "Không tìm thấy nhóm thông số");
  const dup = await db.specDefinition.findFirst({ where: { key, group: { categoryId: g.categoryId }, ...(exceptId ? { id: { not: exceptId } } : {}) } });
  if (dup) throw new AppError("CONFLICT", "Mã thông số đã tồn tại trong danh mục này", { field: "key" });
}

export async function createSpec(groupId: string, input: z.output<typeof specInputSchema>, actor: Actor) {
  await assertSpecKeyUnique(groupId, input.key);
  return db.$transaction(async (tx) => {
    const s = await tx.specDefinition.create({
      data: { ...input, groupId, options: input.type === "SELECT" ? JSON.stringify(input.options) : null },
    });
    await audit(tx, actor, "spec.create", "SpecDefinition", s.id, { after: input });
    return s;
  });
}

export async function updateSpec(id: string, input: z.output<typeof specInputSchema>, actor: Actor) {
  const before = await db.specDefinition.findUnique({ where: { id }, include: { _count: { select: { values: true } } } });
  if (!before) throw new AppError("NOT_FOUND", "Không tìm thấy thông số");
  await assertSpecKeyUnique(before.groupId, input.key, id);
  if (before._count.values && before.type !== input.type) {
    throw new AppError("CONFLICT", "Thông số đã có dữ liệu sản phẩm, không thể đổi kiểu", { field: "type" });
  }
  return db.$transaction(async (tx) => {
    const s = await tx.specDefinition.update({
      where: { id },
      data: { ...input, options: input.type === "SELECT" ? JSON.stringify(input.options) : null },
    });
    await audit(tx, actor, "spec.update", "SpecDefinition", id, { before, after: input });
    return s;
  });
}

export async function deleteSpec(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const n = await tx.productSpecValue.deleteMany({ where: { specId: id } });
    await tx.specDefinition.delete({ where: { id } });
    await audit(tx, actor, "spec.delete", "SpecDefinition", id, { after: { removedValues: n.count } });
  });
}
