/** Admin: voucher (AD-61), banner (AD-60). */
import "server-only";
import { AppError } from "@/lib/errors";
import type { BannerInput, VoucherInput } from "@/lib/validators/admin-marketing";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

// ── Voucher ──

export async function listVouchers(q: { q?: string; state?: string } = {}) {
  const now = new Date();
  const rows = await db.voucher.findMany({
    where: {
      ...(q.q ? { code: { contains: q.q.toUpperCase() } } : {}),
      ...(q.state === "running" ? { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } } : {}),
      ...(q.state === "upcoming" ? { startsAt: { gt: now } } : {}),
      ...(q.state === "ended" ? { endsAt: { lt: now } } : {}),
      ...(q.state === "off" ? { isActive: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((v) => ({ ...v, scopeIds: JSON.parse(v.scopeIds) as string[] }));
}

export async function saveVoucher(id: string | null, input: VoucherInput, actor: Actor) {
  const dup = await db.voucher.findUnique({ where: { code: input.code } });
  if (dup && dup.id !== id) throw new AppError("CONFLICT", "Mã voucher đã tồn tại", { field: "code" });
  const data = { ...input, description: input.description ?? null, maxDiscount: input.type === "PERCENT" ? (input.maxDiscount ?? null) : null, usageLimit: input.usageLimit ?? null, scopeIds: JSON.stringify(input.scope === "ALL" ? [] : input.scopeIds) };
  return db.$transaction(async (tx) => {
    const before = id ? await tx.voucher.findUnique({ where: { id } }) : null;
    if (id && !before) throw new AppError("NOT_FOUND", "Không tìm thấy voucher");
    if (before && before.usedCount > 0 && before.code !== input.code) throw new AppError("VALIDATION_ERROR", "Voucher đã được dùng, không đổi được mã", { field: "code" });
    const v = id ? await tx.voucher.update({ where: { id }, data }) : await tx.voucher.create({ data });
    await audit(tx, actor, id ? "voucher.update" : "voucher.create", "Voucher", v.id, { before, after: v });
    return v;
  });
}

export async function deleteVoucher(id: string, actor: Actor) {
  const v = await db.voucher.findUnique({ where: { id } });
  if (!v) throw new AppError("NOT_FOUND", "Không tìm thấy voucher");
  await db.$transaction(async (tx) => {
    // Đã có người dùng → chỉ tắt, giữ lịch sử
    if (v.usedCount > 0 || (await tx.voucherUsage.count({ where: { voucherId: id } })) > 0) await tx.voucher.update({ where: { id }, data: { isActive: false } });
    else await tx.voucher.delete({ where: { id } });
    await audit(tx, actor, "voucher.delete", "Voucher", id, { before: v });
  });
}

/** Danh mục + sản phẩm để chọn phạm vi voucher */
export async function voucherScopeOptions() {
  const [categories, products] = await Promise.all([
    db.category.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 1000 }),
  ]);
  return { categories, products };
}

// ── Banner ──

export const listBanners = () =>
  db.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }], include: { category: { select: { name: true } } } });

export async function saveBanner(id: string | null, input: BannerInput, actor: Actor) {
  const data = {
    ...input,
    mobileImageUrl: input.mobileImageUrl || null,
    link: input.link || null,
    categoryId: input.position === "CATEGORY" ? (input.categoryId ?? null) : null,
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
  };
  return db.$transaction(async (tx) => {
    const before = id ? await tx.banner.findUnique({ where: { id } }) : null;
    if (id && !before) throw new AppError("NOT_FOUND", "Không tìm thấy banner");
    const b = id ? await tx.banner.update({ where: { id }, data }) : await tx.banner.create({ data });
    await audit(tx, actor, id ? "banner.update" : "banner.create", "Banner", b.id, { before, after: b });
    return b;
  });
}

export async function deleteBanner(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const b = await tx.banner.findUnique({ where: { id } });
    if (!b) throw new AppError("NOT_FOUND", "Không tìm thấy banner");
    await tx.banner.delete({ where: { id } });
    await audit(tx, actor, "banner.delete", "Banner", id, { before: b });
  });
}
