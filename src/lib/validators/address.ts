import { z } from "zod";
import { phoneSchema } from "./auth";

export const addressInputSchema = z.object({
  fullName: z.string().trim().min(2, "Vui lòng nhập họ tên người nhận").max(100),
  phone: phoneSchema,
  provinceCode: z.string().regex(/^\d{2}$/, "Vui lòng chọn tỉnh/thành phố"),
  wardCode: z.string().regex(/^\d{5}$/, "Vui lòng chọn phường/xã"),
  street: z.string().trim().min(3, "Vui lòng nhập số nhà, tên đường").max(200),
});
export type AddressInput = z.infer<typeof addressInputSchema>;

export const savedAddressSchema = addressInputSchema.extend({ isDefault: z.boolean().optional() });
export type SavedAddressInput = z.infer<typeof savedAddressSchema>;

/** Địa chỉ đã chuẩn hóa (kèm tên tỉnh/phường) — snapshot lưu vào đơn hàng */
export type ResolvedAddress = AddressInput & { provinceName: string; wardName: string };

export function formatAddress(a: { street: string; wardName: string; provinceName: string }): string {
  return `${a.street}, ${a.wardName}, ${a.provinceName}`;
}
