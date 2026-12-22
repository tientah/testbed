"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Boxes, ClipboardList, FileText, Flame, FolderTree, Gift, Image as ImageIcon, LayoutDashboard,
  ListChecks, MessageCircleQuestion, Package, PackagePlus, Percent, Receipt, RotateCcw, ScanBarcode, ScrollText,
  Settings, ShieldCheck, Star, Tag, UserCog, Users, Wallet, Mail, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "./admin-nav";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard, report: BarChart3, order: Receipt, return: RotateCcw, warranty: ShieldCheck,
  customer: Users, installment: Wallet, product: Package, category: FolderTree, brand: Tag, spec: ListChecks,
  inventory: Boxes, receipt: PackagePlus, serial: ScanBarcode, banner: ImageIcon, voucher: Percent, flash: Flame,
  combo: Gift, review: Star, question: MessageCircleQuestion, page: FileText, contact: Mail, settings: Settings,
  staff: UserCog, audit: ScrollText,
};

export function AdminSidebarNav({ groups, onNavigate }: { groups: AdminNavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-5 px-3 py-4" aria-label="Menu quản trị">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1 px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon] ?? ClipboardList;
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
                      active ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
