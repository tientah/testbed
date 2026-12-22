import type { Metadata } from "next";
import { Suspense } from "react";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: { default: "In chứng từ", template: "%s | ShopNow" }, robots: { index: false, follow: false } };

/** Trang in (biên nhận, hóa đơn, phiếu giao) — không có header/sidebar */
export default function PrintLayout({ children }: LayoutProps<"/in">) {
  return (
    <div className="bg-white text-black">
      <div className="flex justify-end gap-2 p-3 print:hidden">
        <PrintButton />
      </div>
      <Suspense fallback={<p className="p-6">Đang tải…</p>}>{children}</Suspense>
    </div>
  );
}
