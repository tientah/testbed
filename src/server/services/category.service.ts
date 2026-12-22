import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";
import type { CategoryNode } from "@/lib/catalog-types";

export type { CategoryNode };

/** Cây danh mục đang bật (tối đa 3 cấp) — dùng cho menu, trang chủ */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheTag(CACHE_TAGS.categories);
  cacheLife("hours");

  const rows = await db.category.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, parentId: true, name: true, slug: true, icon: true, imageUrl: true },
  });

  const nodes = new Map<string, CategoryNode>(
    rows.map((r) => [r.id, { id: r.id, name: r.name, slug: r.slug, icon: r.icon, imageUrl: r.imageUrl, children: [] }]),
  );
  const roots: CategoryNode[] = [];
  for (const r of rows) {
    const node = nodes.get(r.id)!;
    const parent = r.parentId ? nodes.get(r.parentId) : undefined;
    if (r.parentId && !parent) continue; // danh mục cha đã tắt → ẩn luôn danh mục con
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}
