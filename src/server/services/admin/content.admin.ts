/** Admin: duyệt đánh giá (AD-70), trả lời hỏi đáp (AD-71) */
import "server-only";
import { AppError } from "@/lib/errors";
import { audit, type Actor } from "@/server/audit";
import { db, type TxClient } from "@/server/db";
import { notifyUser } from "@/server/services/notify.service";

async function recomputeRating(tx: TxClient, productId: string) {
  const agg = await tx.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
  await tx.product.update({ where: { id: productId }, data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count._all } });
}

export async function listReviews(q: { status?: string; rating?: number; q?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = {
    ...(q.status ? { status: q.status } : {}),
    ...(q.rating ? { rating: q.rating } : {}),
    ...(q.q ? { OR: [{ content: { contains: q.q } }, { product: { name: { contains: q.q } } }] } : {}),
  };
  const [total, items, pending] = await Promise.all([
    db.review.count({ where }),
    db.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { product: { select: { name: true, slug: true } }, user: { select: { name: true, email: true } } } }),
    db.review.count({ where: { status: "PENDING" } }),
  ]);
  return { items: items.map((r) => ({ ...r, images: JSON.parse(r.images) as string[] })), total, pending, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function moderateReview(id: string, status: "APPROVED" | "HIDDEN" | "PENDING", actor: Actor) {
  await db.$transaction(async (tx) => {
    const r = await tx.review.findUnique({ where: { id } });
    if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy đánh giá");
    await tx.review.update({ where: { id }, data: { status } });
    await recomputeRating(tx, r.productId);
    await audit(tx, actor, "review.moderate", "Review", id, { before: { status: r.status }, after: { status } });
  });
}

export async function replyReview(id: string, content: string, actor: Actor) {
  const r = await db.$transaction(async (tx) => {
    const r = await tx.review.findUnique({ where: { id }, include: { product: { select: { slug: true, name: true } } } });
    if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy đánh giá");
    // Trả lời = đồng thời duyệt hiển thị
    await tx.review.update({ where: { id }, data: { reply: content, repliedAt: new Date(), status: r.status === "PENDING" ? "APPROVED" : r.status } });
    await recomputeRating(tx, r.productId);
    await audit(tx, actor, "review.reply", "Review", id, { after: { reply: content } });
    return r;
  });
  await notifyUser(r.userId, { type: "REVIEW", title: "ShopNow đã phản hồi đánh giá của bạn", body: r.product.name, link: `/san-pham/${r.product.slug}#danh-gia` });
}

export async function listQuestions(q: { status?: string; q?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = { ...(q.status ? { status: q.status } : {}), ...(q.q ? { OR: [{ content: { contains: q.q } }, { product: { name: { contains: q.q } } }] } : {}) };
  const [total, items] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { product: { select: { name: true, slug: true } }, user: { select: { name: true } }, answeredBy: { select: { name: true } } } }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function answerQuestion(id: string, answer: string, actor: Actor) {
  const q = await db.$transaction(async (tx) => {
    const q = await tx.question.findUnique({ where: { id }, include: { product: { select: { slug: true, name: true } } } });
    if (!q) throw new AppError("NOT_FOUND", "Không tìm thấy câu hỏi");
    await tx.question.update({ where: { id }, data: { answer, answeredById: actor.id, answeredAt: new Date(), status: "ANSWERED" } });
    await audit(tx, actor, "question.answer", "Question", id, { after: { answer } });
    return q;
  });
  await notifyUser(q.userId, { type: "QUESTION", title: "Câu hỏi của bạn đã được trả lời", body: q.product.name, link: `/san-pham/${q.product.slug}#hoi-dap` });
}

export async function hideQuestion(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const q = await tx.question.findUnique({ where: { id } });
    if (!q) throw new AppError("NOT_FOUND", "Không tìm thấy câu hỏi");
    await tx.question.update({ where: { id }, data: { status: "HIDDEN" } });
    await audit(tx, actor, "question.hide", "Question", id, { before: { status: q.status } });
  });
}
