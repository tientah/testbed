import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";

export type BannerView = { id: string; title: string; imageUrl: string; mobileImageUrl: string | null; link: string | null };

/** Banner đang hiển thị theo vị trí (đã lọc thời gian). Cache vài phút để banner hẹn giờ tự bật/tắt. */
export async function getBanners(position: "HOME_SLIDER" | "HOME_SIDE" | "CATEGORY", categoryId?: string): Promise<BannerView[]> {
  "use cache";
  cacheTag(CACHE_TAGS.banners);
  cacheLife("minutes");
  const now = new Date();
  return db.banner.findMany({
    where: {
      position,
      isActive: true,
      ...(categoryId ? { categoryId } : {}),
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, imageUrl: true, mobileImageUrl: true, link: true },
    take: 10,
  });
}
