/** Khuyến mãi phía cửa hàng: flash sale trang chủ, combo mua kèm trên trang sản phẩm */
import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

/** Flash sale đang chạy gần hết giờ nhất (cache vài phút) */
export async function getHomeFlashSale() {
  "use cache";
  cacheTag(CACHE_TAGS.promotions);
  cacheLife("minutes");
  const now = new Date();
  const fs = await db.flashSale.findFirst({
    where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
    orderBy: { endsAt: "asc" },
    include: {
      items: {
        include: {
          variant: {
            select: { price: true, name: true, isActive: true, product: { select: { name: true, slug: true, status: true, deletedAt: true, images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } } } } },
          },
        },
      },
    },
  });
  if (!fs) return null;
  const items = fs.items
    .filter((i) => i.variant.isActive && i.variant.product.status === "ACTIVE" && !i.variant.product.deletedAt)
    .map((i) => ({ id: i.id, name: `${i.variant.product.name} ${i.variant.name}`, slug: i.variant.product.slug, image: i.variant.product.images[0]?.url ?? null, salePrice: i.salePrice, basePrice: i.variant.price, quota: i.quota, sold: i.soldCount }));
  return items.length ? { name: fs.name, endsAt: fs.endsAt, items } : null;
}

/** Sản phẩm mua kèm của một sản phẩm (hiển thị trang sản phẩm) */
export async function combosForProduct(productId: string) {
  await io();
  const now = new Date();
  const rows = await db.combo.findMany({
    where: { mainProductId: productId, isActive: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    include: { items: { include: { product: { select: { id: true, name: true, slug: true, minPrice: true, status: true, deletedAt: true, images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } } } } } } },
  });
  return rows.flatMap((c) =>
    c.items
      .filter((i) => i.product.status === "ACTIVE" && !i.product.deletedAt)
      .map((i) => ({ comboName: c.name, productId: i.product.id, name: i.product.name, slug: i.product.slug, price: i.product.minPrice, discount: i.discountAmount, image: i.product.images[0]?.url ?? null })),
  );
}
