/** Trả góp (FE-19 form đăng ký, AD-34 xử lý) — docs/03 mục 9 */
import "server-only";
import { AppError } from "@/lib/errors";
import { installmentMonthly } from "@/lib/pricing";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";
import { getSetting } from "./settings.service";

export async function installmentQuote(sku: string) {
  const v = await db.productVariant.findFirst({
    where: { sku, isActive: true, product: { status: "ACTIVE", deletedAt: null } },
    select: { id: true, sku: true, name: true, price: true, product: { select: { name: true, slug: true, images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } } } } },
  });
  if (!v) return null;
  const { termRates } = await getSetting("installment");
  return {
    variant: { id: v.id, sku: v.sku, name: `${v.product.name} (${v.name})`, slug: v.product.slug, price: v.price, image: v.product.images[0]?.url ?? null },
    terms: Object.entries(termRates)
      .map(([m, rate]) => ({ months: Number(m), rate }))
      .sort((a, b) => a.months - b.months),
  };
}

export async function createInstallmentRequest(input: { variantId: string; fullName: string; phone: string; idNumber?: string; downPercent: number; termMonths: number }) {
  const v = await db.productVariant.findFirst({ where: { id: input.variantId, isActive: true, product: { status: "ACTIVE", deletedAt: null } }, select: { id: true, price: true } });
  if (!v) throw new AppError("NOT_FOUND", "Sản phẩm không còn kinh doanh");
  const { termRates } = await getSetting("installment");
  const rate = termRates[String(input.termMonths)];
  if (rate === undefined) throw new AppError("VALIDATION_ERROR", "Kỳ hạn không hỗ trợ", { field: "termMonths" });
  const downPayment = Math.floor((v.price * input.downPercent) / 100);
  return db.installmentRequest.create({
    data: { variantId: v.id, fullName: input.fullName, phone: input.phone, idNumber: input.idNumber ?? null, price: v.price, downPayment, termMonths: input.termMonths, monthlyEstimate: installmentMonthly(v.price, downPayment, input.termMonths, rate) },
    select: { id: true },
  });
}

export async function listInstallments(q: { status?: string; q?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = { ...(q.status ? { status: q.status } : {}), ...(q.q ? { OR: [{ phone: { contains: q.q } }, { fullName: { contains: q.q } }] } : {}) };
  const [total, items] = await Promise.all([
    db.installmentRequest.count({ where }),
    db.installmentRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { variant: { select: { sku: true, name: true, product: { select: { name: true } } } }, handledBy: { select: { name: true } } } }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function updateInstallment(id: string, input: { status: string; note?: string }, actor: Actor) {
  await db.$transaction(async (tx) => {
    const r = await tx.installmentRequest.findUnique({ where: { id } });
    if (!r) throw new AppError("NOT_FOUND", "Không tìm thấy yêu cầu");
    await tx.installmentRequest.update({ where: { id }, data: { status: input.status, note: input.note ?? r.note, handledById: actor.id } });
    await audit(tx, actor, "installment.update", "InstallmentRequest", id, { before: { status: r.status, note: r.note }, after: input });
  });
}
