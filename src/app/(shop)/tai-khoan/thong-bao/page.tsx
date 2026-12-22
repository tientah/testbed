import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import { ActionButton } from "@/components/admin/ActionButton";
import { EmptyState } from "@/components/common/EmptyState";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireUserPage } from "@/server/auth/session";
import { listNotifications } from "@/server/services/notification.service";

export const metadata: Metadata = { title: "Thông báo" };

export default function NotificationsPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">Thông báo</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <List />
      </Suspense>
    </section>
  );
}

async function List() {
  const user = await requireUserPage("/tai-khoan/thong-bao");
  const { items, unread } = await listNotifications(user.id, 100);
  if (!items.length) return <EmptyState icon={Bell} title="Chưa có thông báo" />;
  return (
    <>
      {unread > 0 && <ActionButton url="/api/me/notifications/read" body={{}} success="Đã đánh dấu đã đọc">Đánh dấu tất cả đã đọc</ActionButton>}
      <ul className="divide-y rounded-xl border bg-card">
        {items.map((n) => (
          <li key={n.id} className={cn("p-4 text-sm", !n.readAt && "bg-primary/5")}>
            <p className="font-medium">{n.link ? <Link href={n.link} className="hover:text-primary">{n.title}</Link> : n.title}</p>
            <p className="text-muted-foreground">{n.body}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
