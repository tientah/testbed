import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";

export async function getActiveBrands() {
  "use cache";
  cacheTag(CACHE_TAGS.brands);
  cacheLife("hours");

  return db.brand.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true, logoUrl: true },
  });
}

export async function getBrandBySlug(slug: string) {
  const brands = await getActiveBrands();
  return brands.find((b) => b.slug === slug) ?? null;
}
