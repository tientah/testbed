import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";

/** Trang nội dung tĩnh (giới thiệu, chính sách…) */
export async function getPublishedPage(slug: string) {
  "use cache";
  cacheTag(CACHE_TAGS.pages);
  cacheLife("hours");
  return db.page.findFirst({
    where: { slug, isPublished: true },
    select: { title: true, content: true, metaTitle: true, metaDescription: true },
  });
}
