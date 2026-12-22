/**
 * Lấy người dùng hiện tại và kiểm tra quyền ở server.
 * Luôn đọc lại user từ DB: trạng thái khóa, vai trò, sessionVersion là dữ liệu mới nhất,
 * không tin vào giá trị nằm trong JWT.
 */
import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isAdminRole, type AdminRole, type Role } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { hasPermission, type Permission } from "@/lib/permissions";
import { db } from "@/server/db";
import { auth } from "./index";
import { LOGIN_PATH } from "./auth.config";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: Role;
};

/** null nếu chưa đăng nhập, tài khoản bị khóa/xóa, hoặc phiên đã bị vô hiệu */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Auth.js sinh số ngẫu nhiên trước khi đọc cookie → báo Next đây là IO theo request (không đưa vào static shell)
  await io();
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return null;

  const user = await db.user.findUnique({
    where: { id: uid },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatarUrl: true,
      role: true,
      status: true,
      deletedAt: true,
      sessionVersion: true,
    },
  });
  if (!user || user.deletedAt || user.status !== "ACTIVE") return null;
  if (user.sessionVersion !== session.user.sessionVersion) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role as Role,
  };
});

// ── Dùng trong route handler / service: ném AppError ──

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Vui lòng đăng nhập");
  return user;
}

/** Một quyền, hoặc mảng = cần ÍT NHẤT MỘT quyền trong đó */
export async function requirePermission(permission: Permission | readonly Permission[]): Promise<CurrentUser & { role: AdminRole }> {
  const user = await requireUser();
  const list = typeof permission === "string" ? [permission] : permission;
  if (!isAdminRole(user.role) || !list.some((p) => hasPermission(user.role, p))) {
    throw new AppError("FORBIDDEN", "Bạn không có quyền thực hiện thao tác này");
  }
  return user as CurrentUser & { role: AdminRole };
}

// ── Dùng trong page / layout: chuyển hướng ──

export async function requireUserPage(callbackUrl: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`${LOGIN_PATH}?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return user;
}

export async function requireAdminPage(callbackUrl = "/admin"): Promise<CurrentUser & { role: AdminRole }> {
  const user = await requireUserPage(callbackUrl);
  if (!isAdminRole(user.role)) redirect("/");
  return user as CurrentUser & { role: AdminRole };
}
