/** Hồ sơ cá nhân — FE-41 */
import "server-only";
import bcrypt from "bcryptjs";
import { AppError } from "@/lib/errors";
import type { ChangePasswordInput, ProfileInput } from "@/lib/validators/profile";
import { db } from "@/server/db";
import { hashPassword } from "./auth.service";

export async function getProfile(userId: string) {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, phone: true, birthday: true, gender: true, emailVerifiedAt: true, passwordHash: true },
  });
  if (!u) throw new AppError("NOT_FOUND", "Không tìm thấy tài khoản");
  const { passwordHash, birthday, ...rest } = u;
  return { ...rest, birthday: birthday ? birthday.toISOString().slice(0, 10) : null, hasPassword: !!passwordHash };
}

export async function updateProfile(userId: string, input: ProfileInput) {
  await db.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      phone: input.phone,
      birthday: input.birthday ? new Date(`${input.birthday}T00:00:00Z`) : input.birthday === null ? null : undefined,
      gender: input.gender === undefined ? undefined : input.gender,
    },
  });
  return getProfile(userId);
}

export async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!u?.passwordHash || !(await bcrypt.compare(input.currentPassword, u.passwordHash))) {
    throw new AppError("VALIDATION_ERROR", "Mật khẩu hiện tại không đúng", { field: "currentPassword" });
  }
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(input.newPassword) } });
}
