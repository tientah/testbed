/** Quản lý nhân viên (AD-80) & nhật ký thao tác (AD-81). Chỉ SUPER_ADMIN (staff:manage). */
import "server-only";
import { ADMIN_ROLES } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";
import { hashPassword } from "@/server/services/auth.service";

const staffWhere = { role: { in: [...ADMIN_ROLES] }, deletedAt: null };

export async function listStaff() {
  return db.user.findMany({
    where: staffWhere,
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true, email: true, name: true, role: true, status: true, createdAt: true, lockedUntil: true },
  });
}

export async function createStaff(input: { email: string; name: string; role: string; password: string }, actor: Actor) {
  const exists = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new AppError("CONFLICT", "Email đã được sử dụng", { field: "email" });
  return db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: input.email, name: input.name, role: input.role, passwordHash: await hashPassword(input.password), emailVerifiedAt: new Date() }, select: { id: true } });
    await audit(tx, actor, "staff.create", "User", u.id, { after: { email: input.email, name: input.name, role: input.role } });
    return u;
  });
}

export async function updateStaff(id: string, input: { name?: string; role?: string; status?: string; password?: string }, actor: Actor) {
  const u = await db.user.findFirst({ where: { id, ...staffWhere } });
  if (!u) throw new AppError("NOT_FOUND", "Không tìm thấy nhân viên");
  if (id === actor.id && ((input.role && input.role !== u.role) || input.status === "BLOCKED")) {
    throw new AppError("VALIDATION_ERROR", "Không thể tự đổi vai trò hoặc khóa tài khoản của chính mình");
  }
  // Luôn giữ ít nhất một SUPER_ADMIN đang hoạt động
  if (u.role === "SUPER_ADMIN" && ((input.role && input.role !== "SUPER_ADMIN") || input.status === "BLOCKED")) {
    const others = await db.user.count({ where: { role: "SUPER_ADMIN", status: "ACTIVE", deletedAt: null, id: { not: id } } });
    if (!others) throw new AppError("VALIDATION_ERROR", "Phải còn ít nhất một quản trị viên cấp cao");
  }
  // Đổi vai trò / khóa / đặt lại mật khẩu → đăng xuất mọi phiên
  const kick = (input.role && input.role !== u.role) || input.status === "BLOCKED" || !!input.password;
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.role && { role: input.role }),
        ...(input.status && { status: input.status }),
        ...(input.password && { passwordHash: await hashPassword(input.password), failedLoginCount: 0, lockedUntil: null }),
        ...(kick && { sessionVersion: { increment: 1 } }),
      },
    });
    await audit(tx, actor, "staff.update", "User", id, { before: { name: u.name, role: u.role, status: u.status }, after: { ...input, password: input.password ? "***" : undefined } });
  });
}

export async function listAuditLogs(q: { actorId?: string; entityType?: string; action?: string; from?: Date; to?: Date; page?: number }) {
  const pageSize = 50;
  const page = Math.max(1, q.page ?? 1);
  const where = {
    ...(q.actorId ? { actorId: q.actorId } : {}),
    ...(q.entityType ? { entityType: q.entityType } : {}),
    ...(q.action ? { action: { contains: q.action } } : {}),
    ...(q.from || q.to ? { createdAt: { ...(q.from && { gte: q.from }), ...(q.to && { lte: q.to }) } } : {}),
  };
  const [total, items, entityTypes] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.findMany({ distinct: ["entityType"], select: { entityType: true } }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)), entityTypes: entityTypes.map((e) => e.entityType).sort() };
}
