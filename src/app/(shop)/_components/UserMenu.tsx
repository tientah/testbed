import Link from "next/link";
import { User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isAdminRole } from "@/lib/constants";
import { getCurrentUser } from "@/server/auth/session";
import { NotificationBell } from "@/components/shop/NotificationBell";
import { UserMenuDropdown } from "@/components/shop/UserMenuDropdown";

/** Đọc phiên đăng nhập → phải đặt trong <Suspense> */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Button asChild variant="ghost" size="lg">
        <Link href="/dang-nhap">
          <User /> <span className="hidden sm:inline">Đăng nhập</span>
        </Link>
      </Button>
    );
  }
  return (
    <>
      <NotificationBell />
      <UserMenuDropdown name={user.name} email={user.email} isAdmin={isAdminRole(user.role)} />
    </>
  );
}

export function UserMenuFallback() {
  return <div className="h-9 w-9 animate-pulse rounded-lg bg-muted sm:w-28" aria-hidden />;
}
