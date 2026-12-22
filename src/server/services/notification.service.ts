/** Thông báo web (FE-47) — bản ghi tạo ở notify.service / order-workflow */
import "server-only";
import { db } from "@/server/db";

export async function listNotifications(userId: string, take = 20) {
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take, select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true, type: true } }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unread };
}

export async function markRead(userId: string, id?: string) {
  await db.notification.updateMany({ where: { userId, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
}
