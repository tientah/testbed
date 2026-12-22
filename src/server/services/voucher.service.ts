/** Voucher — FE-31, AD-61. Tính tiền ở lib/pricing.ts; ở đây kiểm tra điều kiện cần DB. */
import "server-only";
import { AppError } from "@/lib/errors";
import type { VoucherRule } from "@/lib/pricing";
import { db, type TxClient } from "@/server/db";

export type ResolvedVoucher = { id: string; rule: VoucherRule };

export const normalizeCode = (code: string) => code.trim().toUpperCase();

/**
 * Tìm voucher và kiểm tra: đang bật, trong thời gian, còn lượt, chưa vượt giới hạn mỗi khách
 * (theo tài khoản, hoặc số điện thoại nhận hàng với khách vãng lai).
 * Điều kiện phụ thuộc giỏ (đơn tối thiểu, phạm vi) do pricing.ts kiểm tra.
 */
export async function resolveVoucher(
  rawCode: string,
  who: { userId?: string | null; phone?: string | null },
  client: typeof db | TxClient = db,
  now = new Date(),
): Promise<ResolvedVoucher> {
  const code = normalizeCode(rawCode);
  const v = await client.voucher.findUnique({ where: { code } });
  if (!v || !v.isActive) throw new AppError("VOUCHER_INVALID", "Mã giảm giá không tồn tại");
  if (now < v.startsAt) throw new AppError("VOUCHER_INVALID", "Mã giảm giá chưa đến thời gian áp dụng");
  if (now > v.endsAt) throw new AppError("VOUCHER_INVALID", "Mã giảm giá đã hết hạn");
  if (v.usageLimit !== null && v.usedCount >= v.usageLimit) throw new AppError("VOUCHER_INVALID", "Mã giảm giá đã hết lượt sử dụng");

  const or = [
    ...(who.userId ? [{ userId: who.userId }] : []),
    ...(who.phone ? [{ phone: who.phone }] : []),
  ];
  if (or.length) {
    const used = await client.voucherUsage.count({ where: { voucherId: v.id, OR: or } });
    if (used >= v.perUserLimit) throw new AppError("VOUCHER_INVALID", "Bạn đã dùng hết lượt của mã giảm giá này");
  }

  return {
    id: v.id,
    rule: {
      code: v.code,
      type: v.type as VoucherRule["type"],
      value: v.value,
      maxDiscount: v.maxDiscount,
      minOrderValue: v.minOrderValue,
      scope: v.scope as VoucherRule["scope"],
      scopeIds: JSON.parse(v.scopeIds) as string[],
      applyToSaleItems: v.applyToSaleItems,
    },
  };
}

/** Giữ một lượt dùng — gọi trong transaction tạo đơn; hết lượt (đặt đồng thời) → lỗi */
export async function consumeVoucher(
  tx: TxClient,
  voucher: ResolvedVoucher,
  data: { orderId: string; userId: string | null; phone: string; discount: number },
) {
  const affected = await tx.$executeRaw`
    UPDATE Voucher SET usedCount = usedCount + 1, updatedAt = CURRENT_TIMESTAMP
    WHERE id = ${voucher.id} AND (usageLimit IS NULL OR usedCount < usageLimit)`;
  if (affected === 0) throw new AppError("VOUCHER_INVALID", "Mã giảm giá vừa hết lượt sử dụng");
  await tx.voucherUsage.create({ data: { voucherId: voucher.id, ...data } });
}

/** Voucher công khai đang chạy — hiện gợi ý ở giỏ hàng */
export async function listActiveVouchers(now = new Date()) {
  const rows = await db.voucher.findMany({
    where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
    orderBy: { endsAt: "asc" },
    take: 10,
  });
  return rows
    .filter((v) => v.usageLimit === null || v.usedCount < v.usageLimit)
    .map((v) => ({ code: v.code, description: v.description, type: v.type, value: v.value, maxDiscount: v.maxDiscount, minOrderValue: v.minOrderValue, endsAt: v.endsAt }));
}
