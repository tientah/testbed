/** Admin: khách hàng (AD-50). */
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { AppError } from "@/lib/errors";
import { normalizePhone } from "@/lib/text";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";

export async function listCustomers(q: { q?: string; status?: string; page?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = 20;
  const where: Prisma.UserWhereInput = { role: "CUSTOMER", deletedAt: null, ...(q.status ? { status: q.status } : {}) };
  if (q.q) {
    const t = q.q.trim();
    where.OR = [{ name: { contains: t } }, { email: { contains: t.toLowerCase() } }, { phone: { contains: normalizePhone(t) } }];
  }
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  const stats = await db.order.groupBy({
    by: ["userId"],
    where: { userId: { in: rows.map((r) => r.id) } },
    _count: { _all: true },
  });
  const spent = await db.order.groupBy({
    by: ["userId"],
    where: { userId: { in: rows.map((r) => r.id) }, status: "COMPLETED" },
    _sum: { total: true },
  });
  return {
    items: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      status: u.status,
      createdAt: u.createdAt,
      orderCount: stats.find((s) => s.userId === u.id)?._count._all ?? 0,
      totalSpent: spent.find((s) => s.userId === u.id)?._sum.total ?? 0,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getCustomer(id: string) {
  const u = await db.user.findFirst({
    where: { id, role: "CUSTOMER", deletedAt: null },
    include: {
      addresses: { orderBy: { isDefault: "desc" } },
      orders: { orderBy: { createdAt: "desc" }, take: 50, select: { code: true, status: true, total: true, createdAt: true, paymentMethod: true } },
      reviews: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, rating: true, content: true, status: true, createdAt: true, product: { select: { name: true, slug: true } } } },
    },
  });
  if (!u) throw new AppError("NOT_FOUND", "Không tìm thấy khách hàng");
  const completed = u.orders.filter((o) => o.status === "COMPLETED");
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    status: u.status,
    birthday: u.birthday,
    gender: u.gender,
    emailVerifiedAt: u.emailVerifiedAt,
    createdAt: u.createdAt,
    addresses: u.addresses,
    orders: u.orders,
    reviews: u.reviews,
    totalSpent: completed.reduce((n, o) => n + o.total, 0),
  };
}

export async function setCustomerBlocked(id: string, blocked: boolean, actor: Actor) {
  const u = await db.user.findFirst({ where: { id, role: "CUSTOMER", deletedAt: null } });
  if (!u) throw new AppError("NOT_FOUND", "Không tìm thấy khách hàng");
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      // Tăng sessionVersion để đăng xuất mọi phiên đang mở
      data: { status: blocked ? "BLOCKED" : "ACTIVE", ...(blocked ? { sessionVersion: { increment: 1 } } : { failedLoginCount: 0, lockedUntil: null }) },
    });
    await audit(tx, actor, blocked ? "customer.block" : "customer.unblock", "User", id, { before: { status: u.status } });
  });
}
