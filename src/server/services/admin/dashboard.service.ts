/** Dashboard admin (AD-01). Doanh thu = đơn COMPLETED (theo ngày giao) trừ tiền đã hoàn. */
import "server-only";
import { db } from "@/server/db";
import { getSetting } from "../settings.service";

const DAY = 86_400_000;
const VN = 7 * 3600_000;
/** Ngày theo giờ VN: "YYYY-MM-DD" */
export const vnDate = (d: Date) => new Date(d.getTime() + VN).toISOString().slice(0, 10);
const startOfVnDay = (key: string) => new Date(`${key}T00:00:00+07:00`);

function pct(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

async function revenueBetween(from: Date, to: Date) {
  const [orders, refunds] = await Promise.all([
    db.order.aggregate({ where: { status: { in: ["COMPLETED", "RETURNED"] }, deliveredAt: { gte: from, lt: to } }, _sum: { total: true }, _count: { _all: true } }),
    db.refund.aggregate({ where: { createdAt: { gte: from, lt: to } }, _sum: { amount: true } }),
  ]);
  return (orders._sum.total ?? 0) - (refunds._sum.amount ?? 0);
}

export async function getDashboardSummary(now = new Date()) {
  const today = startOfVnDay(vnDate(now));
  const tomorrow = new Date(today.getTime() + DAY);
  const yesterday = new Date(today.getTime() - DAY);
  const [revToday, revYesterday, ordersToday, ordersYesterday, pending, custToday, custYesterday] = await Promise.all([
    revenueBetween(today, tomorrow),
    revenueBetween(yesterday, today),
    db.order.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
    db.order.count({ where: { createdAt: { gte: yesterday, lt: today } } }),
    db.order.count({ where: { status: { in: ["PENDING", "CONFIRMED"] } } }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: { gte: today, lt: tomorrow } } }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: { gte: yesterday, lt: today } } }),
  ]);
  return {
    revenueToday: { value: revToday, change: pct(revToday, revYesterday) },
    ordersToday: { value: ordersToday, change: pct(ordersToday, ordersYesterday) },
    pendingOrders: pending,
    newCustomers: { value: custToday, change: pct(custToday, custYesterday) },
  };
}

export type RevenuePoint = { key: string; label: string; revenue: number; orders: number };

/** Doanh thu và số đơn hoàn thành theo ngày / tuần / tháng trong khoảng [from, to] (ngày VN, tính cả hai đầu) */
export async function getRevenueSeries(fromKey: string, toKey: string, groupBy: "day" | "week" | "month"): Promise<RevenuePoint[]> {
  const from = startOfVnDay(fromKey);
  const to = new Date(startOfVnDay(toKey).getTime() + DAY);
  const [orders, refunds] = await Promise.all([
    db.order.findMany({ where: { status: { in: ["COMPLETED", "RETURNED"] }, deliveredAt: { gte: from, lt: to } }, select: { total: true, deliveredAt: true } }),
    db.refund.findMany({ where: { createdAt: { gte: from, lt: to } }, select: { amount: true, createdAt: true } }),
  ]);

  const bucket = (d: Date): { key: string; label: string } => {
    const day = vnDate(d);
    if (groupBy === "month") return { key: day.slice(0, 7), label: `${day.slice(5, 7)}/${day.slice(0, 4)}` };
    if (groupBy === "week") {
      const dt = startOfVnDay(day);
      const weekday = (new Date(dt.getTime() + VN).getUTCDay() + 6) % 7; // Thứ 2 = 0
      const monday = vnDate(new Date(dt.getTime() - weekday * DAY));
      return { key: monday, label: `Tuần ${monday.slice(8, 10)}/${monday.slice(5, 7)}` };
    }
    return { key: day, label: `${day.slice(8, 10)}/${day.slice(5, 7)}` };
  };

  const points = new Map<string, RevenuePoint>();
  for (let t = from.getTime(); t < to.getTime(); t += DAY) {
    const b = bucket(new Date(t));
    if (!points.has(b.key)) points.set(b.key, { ...b, revenue: 0, orders: 0 });
  }
  for (const o of orders) {
    const p = points.get(bucket(o.deliveredAt!).key);
    if (p) {
      p.revenue += o.total;
      p.orders += 1;
    }
  }
  for (const r of refunds) {
    const p = points.get(bucket(r.createdAt).key);
    if (p) p.revenue -= r.amount;
  }
  return [...points.values()];
}

export async function getTopProducts(fromKey: string, toKey: string, limit = 10) {
  const rows = await db.orderItem.groupBy({
    by: ["productId", "productName"],
    where: {
      order: { status: "COMPLETED", deliveredAt: { gte: startOfVnDay(fromKey), lt: new Date(startOfVnDay(toKey).getTime() + DAY) } },
    },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: limit,
  });
  return rows.map((r) => ({ productId: r.productId, name: r.productName, quantity: r._sum.quantity ?? 0, revenue: r._sum.lineTotal ?? 0 }));
}

export async function getTopCustomers(fromKey: string, toKey: string, limit = 10) {
  const rows = await db.order.groupBy({
    by: ["userId"],
    where: { userId: { not: null }, status: "COMPLETED", deliveredAt: { gte: startOfVnDay(fromKey), lt: new Date(startOfVnDay(toKey).getTime() + DAY) } },
    _sum: { total: true },
    _count: { _all: true },
    orderBy: { _sum: { total: "desc" } },
    take: limit,
  });
  const users = await db.user.findMany({ where: { id: { in: rows.map((r) => r.userId!) } }, select: { id: true, name: true, email: true } });
  return rows.map((r) => ({ ...users.find((u) => u.id === r.userId)!, orders: r._count._all, spent: r._sum.total ?? 0 }));
}

export async function getAlerts() {
  const { lowStockThreshold } = await getSetting("inventory");
  const [lowStock, returns, questions, reviews, warranty, installments, contacts] = await Promise.all([
    db.$queryRaw<{ id: string; sku: string; name: string; productName: string; available: number }[]>`
      SELECT v.id, v.sku, v.name, p.name AS productName, (v.stock - v.reserved) AS available
      FROM ProductVariant v JOIN Product p ON p.id = v.productId
      WHERE v.isActive = 1 AND p.deletedAt IS NULL AND p.status = 'ACTIVE'
        AND (v.stock - v.reserved) <= COALESCE(v.lowStockThreshold, ${lowStockThreshold})
      ORDER BY available ASC LIMIT 10`,
    db.returnRequest.count({ where: { status: "REQUESTED" } }),
    db.question.count({ where: { status: "PENDING" } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.warrantyTicket.count({ where: { status: "RECEIVED" } }),
    db.installmentRequest.count({ where: { status: "NEW" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
  ]);
  return {
    lowStock: lowStock.map((r) => ({ ...r, available: Number(r.available) })),
    counts: { returns, questions, reviews, warranty, installments, contacts },
  };
}
