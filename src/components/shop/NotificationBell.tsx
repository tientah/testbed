"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type N = { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };

/** Chuông thông báo: tải khi mở trang + mỗi 60 giây khi tab đang hiển thị */
export function NotificationBell() {
  const pathname = usePathname();
  const [data, setData] = useState<{ items: N[]; unread: number }>({ items: [], unread: 0 });
  const load = useCallback(() => api<{ items: N[]; unread: number }>("/api/me/notifications").then(setData, () => {}), []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load, pathname]);

  async function read(id?: string) {
    await api("/api/me/notifications/read", { method: "POST", body: { id } }).catch(() => {});
    load();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="relative" aria-label={`Thông báo${data.unread ? ` (${data.unread} chưa đọc)` : ""}`}>
          <Bell />
          {data.unread > 0 && <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-white">{data.unread > 9 ? "9+" : data.unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="font-semibold">Thông báo</span>
          {data.unread > 0 && <button type="button" className="text-xs text-primary hover:underline" onClick={() => read()}>Đánh dấu đã đọc</button>}
        </div>
        {data.items.length === 0 && <p className="px-2 py-4 text-center text-sm text-muted-foreground">Chưa có thông báo</p>}
        <div className="max-h-96 overflow-auto">
          {data.items.map((n) => (
            <DropdownMenuItem key={n.id} asChild>
              <Link href={n.link ?? "/tai-khoan/thong-bao"} onClick={() => !n.readAt && read(n.id)} className={cn("block space-y-0.5", !n.readAt && "bg-primary/5")}>
                <span className="block text-sm font-medium">{n.title}</span>
                <span className="block text-xs text-muted-foreground">{n.body}</span>
                <span className="block text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</span>
              </Link>
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuItem asChild><Link href="/tai-khoan/thong-bao" className="justify-center text-sm text-primary">Xem tất cả</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
