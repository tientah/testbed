"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Heart, KeyRound, MapPin, Package, RotateCcw, ShieldCheck, User } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/tai-khoan", label: "Hồ sơ", icon: User, exact: true },
  { href: "/tai-khoan/don-hang", label: "Đơn hàng của tôi", icon: Package },
  { href: "/tai-khoan/doi-tra", label: "Đổi trả", icon: RotateCcw },
  { href: "/tai-khoan/thong-bao", label: "Thông báo", icon: Bell },
  { href: "/tai-khoan/bao-hanh", label: "Bảo hành của tôi", icon: ShieldCheck },
  { href: "/tai-khoan/yeu-thich", label: "Sản phẩm yêu thích", icon: Heart },
  { href: "/tai-khoan/dia-chi", label: "Sổ địa chỉ", icon: MapPin },
  { href: "/tai-khoan/doi-mat-khau", label: "Đổi mật khẩu", icon: KeyRound },
];

export function AccountNav() {
  return <AccountNavLinks pathname={usePathname()} />;
}

/** Bản không đọc URL — dùng làm fallback khi prerender */
export function AccountNavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Tài khoản" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = !!pathname && (exact ? pathname === href : pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm",
              active ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
