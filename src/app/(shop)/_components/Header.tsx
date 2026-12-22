import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/common/Logo";
import { CartButton } from "@/components/shop/cart/CartButton";
import { CategoryMenuDesktop, CategoryMenuMobile } from "@/components/shop/CategoryMenu";
import { SearchBox } from "@/components/shop/SearchBox";
import { getCategoryTree } from "@/server/services/category.service";
import { getSetting } from "@/server/services/settings.service";
import { UserMenu, UserMenuFallback } from "./UserMenu";

function SearchFallback({ className }: { className?: string }) {
  return <div className={`h-10 rounded-lg border bg-surface ${className ?? ""}`} />;
}

export async function Header() {
  const [categories, shop] = await Promise.all([getCategoryTree(), getSetting("shop")]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="hidden bg-primary text-xs text-primary-foreground md:block">
        <div className="container-page flex h-8 items-center justify-between">
          <span>
            Hotline:{" "}
            <a href={`tel:${shop.hotline.replace(/\s/g, "")}`} className="font-semibold">
              {shop.hotline}
            </a>
          </span>
          <nav className="flex gap-5">
            <Link href="/tra-cuu-don-hang" className="hover:underline">
              Tra cứu đơn hàng
            </Link>
            <Link href="/bao-hanh" className="hover:underline">
              Tra cứu bảo hành
            </Link>
            <Link href="/lien-he" className="hover:underline">
              Liên hệ
            </Link>
          </nav>
        </div>
      </div>

      <div className="container-page flex h-16 items-center gap-2 lg:gap-4">
        <CategoryMenuMobile categories={categories} />
        <Logo />
        <CategoryMenuDesktop categories={categories} />
        {/* SearchBox đọc query string → cần Suspense */}
        <Suspense fallback={<SearchFallback className="hidden flex-1 md:block" />}>
          <SearchBox className="hidden flex-1 md:block" />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <CartButton />
          <Suspense fallback={<UserMenuFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>

      <div className="container-page pb-3 md:hidden">
        <Suspense fallback={<SearchFallback />}>
          <SearchBox />
        </Suspense>
      </div>
    </header>
  );
}
