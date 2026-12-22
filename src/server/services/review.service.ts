/** Đánh giá (FE-21) và hỏi đáp (FE-22) phía khách. Nội dung hiển thị dạng text thuần (React tự escape). */
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { AppError } from "@/lib/errors";
import { db } from "@/server/db";
import { CACHE_TAGS } from "@/server/cache-tags";

const maskName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts.slice(0, -1).map((p) => p[0]).join(". ")}. ${parts.at(-1)}` : name;
};

export async function createReview(userId: string, input: { orderItemId: string; rating: number; content: string; images: string[] }) {
  const it = await db.orderItem.findUnique({ where: { id: input.orderItemId }, include: { order: { select: { userId: true, status: true } }, review: { select: { id: true } } } });
  if (!it || it.order.userId !== userId) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm đã mua");
  if (it.order.status !== "COMPLETED") throw new AppError("VALIDATION_ERROR", "Chỉ đánh giá được sau khi nhận hàng thành công");
  if (it.review) throw new AppError("CONFLICT", "Bạn đã đánh giá sản phẩm này");
  return db.review.create({ data: { productId: it.productId, userId, orderItemId: it.id, rating: input.rating, content: input.content, images: JSON.stringify(input.images) }, select: { id: true, status: true } });
}

/** Đánh giá đã duyệt + phân bố số sao. Cache theo tag "reviews" (admin duyệt thì xóa). */
export async function getProductReviews(productId: string, page = 1) {
  "use cache";
  cacheTag(CACHE_TAGS.reviews);
  cacheLife("hours");
  const pageSize = 5;
  const where = { productId, status: "APPROVED" };
  const [total, rows, dist] = await Promise.all([
    db.review.count({ where }),
    db.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { user: { select: { name: true } } } }),
    db.review.groupBy({ by: ["rating"], where, _count: { _all: true } }),
  ]);
  return {
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: dist.find((d) => d.rating === star)?._count._all ?? 0 })),
    items: rows.map((r) => ({ id: r.id, author: maskName(r.user.name), rating: r.rating, content: r.content, images: JSON.parse(r.images) as string[], reply: r.reply, createdAt: r.createdAt })),
  };
}

export async function askQuestion(userId: string, input: { productId: string; content: string }) {
  const p = await db.product.findFirst({ where: { id: input.productId, deletedAt: null, status: "ACTIVE" }, select: { id: true } });
  if (!p) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm");
  return db.question.create({ data: { productId: p.id, userId, content: input.content }, select: { id: true } });
}

export async function getProductQuestions(productId: string) {
  "use cache";
  cacheTag(CACHE_TAGS.reviews);
  cacheLife("hours");
  const rows = await db.question.findMany({ where: { productId, status: "ANSWERED" }, orderBy: { answeredAt: "desc" }, take: 30, include: { user: { select: { name: true } } } });
  return rows.map((q) => ({ id: q.id, author: maskName(q.user.name), content: q.content, answer: q.answer, createdAt: q.createdAt, answeredAt: q.answeredAt }));
}

/** Các dòng của đơn có thể / đã đánh giá — cho trang chi tiết đơn của khách */
export async function reviewStateForOrder(userId: string, code: string) {
  const o = await db.order.findUnique({ where: { code }, select: { userId: true, status: true, items: { select: { id: true, review: { select: { rating: true, status: true } } } } } });
  if (!o || o.userId !== userId || o.status !== "COMPLETED") return {};
  return Object.fromEntries(o.items.map((i) => [i.id, i.review]));
}

// ── Yêu thích (FE-44) ──

export async function toggleWishlist(userId: string, productId: string, on: boolean) {
  if (on) {
    const p = await db.product.findFirst({ where: { id: productId, deletedAt: null }, select: { id: true } });
    if (!p) throw new AppError("NOT_FOUND", "Không tìm thấy sản phẩm");
    await db.wishlist.upsert({ where: { userId_productId: { userId, productId } }, create: { userId, productId }, update: {} });
  } else {
    await db.wishlist.deleteMany({ where: { userId, productId } });
  }
}

export async function wishlistIds(userId: string): Promise<string[]> {
  return (await db.wishlist.findMany({ where: { userId }, select: { productId: true }, orderBy: { createdAt: "desc" } })).map((w) => w.productId);
}
