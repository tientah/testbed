import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/common/Logo";
import { ADMIN_NAV } from "@/components/admin/admin-nav";
import { AdminMobileNav } from "@/components/admin/AdminMobileNav";
import { AdminSidebarNav } from "@/components/admin/AdminSidebar";
import { UserMenuDropdown } from "@/components/shop/UserMenuDropdown";
import { ROLE_LABELS } from "@/lib/constants";
import { hasAnyPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";

export const metadata: Metadata = {
  title: { default: "Quản trị", template: "%s | ShopNow Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => hasAnyPermission(user.role, i.anyOf)) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="flex min-h-svh bg-surface">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 overflow-y-auto border-r bg-background lg:block">
        <div className="flex h-14 items-center border-b px-4">
          <Logo href="/admin" />
        </div>
        <AdminSidebarNav groups={groups} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4">
          <AdminMobileNav groups={groups} />
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{ROLE_LABELS[user.role]}</span>
          <Link href="/" className="ml-auto text-sm text-muted-foreground hover:text-primary">
            Xem cửa hàng ↗
          </Link>
          <UserMenuDropdown name={user.name} email={user.email} isAdmin />
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

function AdminSkeleton() {
  return (
    <div className="flex min-h-svh bg-surface" aria-busy>
      <div className="hidden w-60 border-r bg-background lg:block" />
      <div className="flex-1 p-6">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
