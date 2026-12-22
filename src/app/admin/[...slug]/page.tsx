import { notFound } from "next/navigation";
import { Construction, ShieldX } from "lucide-react";
import { findNavItem } from "@/components/admin/admin-nav";
import { hasAnyPermission } from "@/lib/permissions";
import { requireAdminPage } from "@/server/auth/session";

/** Trang tạm cho các chức năng admin chưa làm — thay dần bằng trang thật theo lộ trình. */
export default async function AdminPlaceholderPage({ params }: PageProps<"/admin/[...slug]">) {
  const { slug } = await params;
  const path = `/admin/${slug.join("/")}`;
  const item = findNavItem(path);
  if (!item) notFound();

  const user = await requireAdminPage(path);
  const allowed = hasAnyPermission(user.role, item.anyOf);

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      {allowed ? (
        <>
          <Construction className="size-12 text-amber-500" aria-hidden />
          <h1 className="text-xl font-semibold">{item.label}</h1>
          <p className="text-muted-foreground">Chức năng đang phát triển — dự kiến ở Giai đoạn {item.phase}.</p>
        </>
      ) : (
        <>
          <ShieldX className="size-12 text-destructive" aria-hidden />
          <h1 className="text-xl font-semibold">Không có quyền truy cập</h1>
          <p className="text-muted-foreground">Tài khoản của bạn không được phép dùng chức năng “{item.label}”.</p>
        </>
      )}
    </div>
  );
}
