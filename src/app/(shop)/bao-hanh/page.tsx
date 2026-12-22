import type { Metadata } from "next";
import { io } from "next/cache";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ShieldCheck, ShieldX } from "lucide-react";
import { SerialLookupForm } from "@/components/shop/lookup/LookupForms";
import { formatDate } from "@/lib/format";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { getClientIp } from "@/server/http";
import { RATE_LIMITS, hitRateLimit } from "@/server/rate-limit";
import { lookupWarrantyBySerial } from "@/server/services/warranty.service";

export const metadata: Metadata = { title: "Tra cứu bảo hành", description: "Tra cứu thời hạn bảo hành và tình trạng sửa chữa bằng số serial / IMEI." };

export default function WarrantyLookupPage({ searchParams }: PageProps<"/bao-hanh">) {
  return (
    <div className="container-page max-w-2xl space-y-6 py-8">
      <h1 className="text-2xl font-bold">Tra cứu bảo hành</h1>
      <Suspense fallback={<div className="h-32 animate-pulse rounded-xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/bao-hanh">, "searchParams">) {
  const q = (await searchParams).q;
  const serial = typeof q === "string" ? q.trim().toUpperCase().slice(0, 40) : "";
  let body: React.ReactNode = null;
  if (serial) {
    await io();
    const rl = await hitRateLimit(`warranty-lookup:${getClientIp(await headers())}`, RATE_LIMITS.lookup);
    const r = rl.allowed ? await lookupWarrantyBySerial(serial) : null;
    if (!rl.allowed) body = <p role="alert" className="text-destructive">Bạn tra cứu quá nhanh, vui lòng thử lại sau ít phút.</p>;
    else if (!r || !r.sold) body = <p role="alert">Không tìm thấy thông tin bảo hành cho serial <strong>{serial}</strong>. Vui lòng kiểm tra lại hoặc liên hệ hotline.</p>;
    else {
      const w = r.warranty;
      const ok = w?.status === "ACTIVE";
      body = (
        <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-6" aria-live="polite">
          <div className="flex items-center gap-3">
            {ok ? <ShieldCheck className="size-10 text-emerald-600" aria-hidden /> : <ShieldX className="size-10 text-destructive" aria-hidden />}
            <div>
              <p className="font-semibold">{r.productName} <span className="text-muted-foreground">({r.variantName})</span></p>
              <p className="font-mono text-sm">{r.serial}</p>
            </div>
          </div>
          {w ? (
            <p>
              {w.status === "ACTIVE" ? "Còn bảo hành" : w.status === "VOID" ? "Bảo hành đã bị vô hiệu (sản phẩm đã đổi/trả)" : "Đã hết hạn bảo hành"} — từ {formatDate(w.startDate)} đến <strong>{formatDate(w.endDate)}</strong>.
            </p>
          ) : (
            <p>Sản phẩm chưa kích hoạt bảo hành (đơn hàng chưa hoàn thành).</p>
          )}
          {w && w.tickets.length > 0 && (
            <div>
              <h2 className="mb-1 text-sm font-semibold">Lịch sử bảo hành</h2>
              <ul className="space-y-1 text-sm">
                {w.tickets.map((t) => (
                  <li key={t.code}>Phiếu {t.code} · {formatDate(t.createdAt)} · <strong>{WARRANTY_TICKET_LABELS[t.status]}</strong></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      );
    }
  }
  return (
    <>
      <SerialLookupForm initial={serial} />
      {body}
    </>
  );
}
