/** Sổ địa chỉ — FE-42 */
import "server-only";
import { LIMITS } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import type { SavedAddressInput } from "@/lib/validators/address";
import { db } from "@/server/db";
import { resolveLocation } from "./location.service";

const select = {
  id: true,
  fullName: true,
  phone: true,
  provinceCode: true,
  provinceName: true,
  wardCode: true,
  wardName: true,
  street: true,
  isDefault: true,
} as const;

export type AddressView = {
  id: string;
  fullName: string;
  phone: string;
  provinceCode: string;
  provinceName: string;
  wardCode: string;
  wardName: string;
  street: string;
  isDefault: boolean;
};

export function listAddresses(userId: string): Promise<AddressView[]> {
  return db.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select });
}

export async function getAddress(userId: string, id: string): Promise<AddressView> {
  const a = await db.address.findFirst({ where: { id, userId }, select });
  if (!a) throw new AppError("NOT_FOUND", "Không tìm thấy địa chỉ");
  return a;
}

export async function createAddress(userId: string, input: SavedAddressInput): Promise<AddressView> {
  const location = resolveLocation(input.provinceCode, input.wardCode);
  return db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= LIMITS.maxAddresses) {
      throw new AppError("VALIDATION_ERROR", `Chỉ lưu được tối đa ${LIMITS.maxAddresses} địa chỉ`);
    }
    // Địa chỉ đầu tiên luôn là mặc định
    const isDefault = count === 0 || !!input.isDefault;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.create({
      data: { userId, fullName: input.fullName, phone: input.phone, street: input.street, ...location, isDefault },
      select,
    });
  });
}

export async function updateAddress(userId: string, id: string, input: SavedAddressInput): Promise<AddressView> {
  const location = resolveLocation(input.provinceCode, input.wardCode);
  return db.$transaction(async (tx) => {
    const current = await tx.address.findFirst({ where: { id, userId } });
    if (!current) throw new AppError("NOT_FOUND", "Không tìm thấy địa chỉ");
    // Không cho bỏ mặc định trực tiếp: phải chọn địa chỉ khác làm mặc định
    const isDefault = current.isDefault || !!input.isDefault;
    if (isDefault && !current.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.update({
      where: { id },
      data: { fullName: input.fullName, phone: input.phone, street: input.street, ...location, isDefault },
      select,
    });
  });
}

export async function setDefaultAddress(userId: string, id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const a = await tx.address.findFirst({ where: { id, userId } });
    if (!a) throw new AppError("NOT_FOUND", "Không tìm thấy địa chỉ");
    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    await tx.address.update({ where: { id }, data: { isDefault: true } });
  });
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const a = await tx.address.findFirst({ where: { id, userId } });
    if (!a) throw new AppError("NOT_FOUND", "Không tìm thấy địa chỉ");
    await tx.address.delete({ where: { id } });
    // Xóa địa chỉ mặc định → địa chỉ cũ nhất còn lại thành mặc định
    if (a.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
