import { Suspense } from "react";
import { AccountNav, AccountNavLinks } from "@/components/account/AccountNav";

export default function AccountLayout({ children }: LayoutProps<"/tai-khoan">) {
  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Suspense fallback={<AccountNavLinks />}>
          <AccountNav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
