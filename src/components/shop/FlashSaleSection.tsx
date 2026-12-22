import Link from "next/link";
import { Zap } from "lucide-react";
import { Countdown } from "@/components/common/Countdown";
import { ProductImage } from "@/components/common/ProductImage";
import { formatVND } from "@/lib/format";

type Item = { id: string; name: string; slug: string; image: string | null; salePrice: number; basePrice: number; quota: number; sold: number };

export function FlashSaleSection({ sale }: { sale: { name: string; endsAt: Date; items: Item[] } }) {
  return (
    <section aria-labelledby="flash-title" className="rounded-2xl bg-gradient-to-r from-red-600 to-orange-500 p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-white">
        <h2 id="flash-title" className="flex items-center gap-2 text-xl font-bold"><Zap className="fill-yellow-300 text-yellow-300" aria-hidden /> {sale.name}</h2>
        <p className="text-sm">Kết thúc sau <Countdown to={sale.endsAt} className="rounded bg-black/30 px-2 py-0.5 font-mono font-semibold" /></p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {sale.items.map((it) => {
          const pct = Math.min(100, Math.round((it.sold / it.quota) * 100));
          return (
            <li key={it.id} className="rounded-xl bg-card p-3">
              <Link href={`/san-pham/${it.slug}`} className="block space-y-2">
                <ProductImage src={it.image} alt={it.name} sizes="200px" />
                <p className="line-clamp-2 text-sm font-medium">{it.name}</p>
                <p className="font-bold text-sale">{formatVND(it.salePrice)} <span className="text-xs font-normal text-muted-foreground line-through">{formatVND(it.basePrice)}</span></p>
                <div className="relative h-4 overflow-hidden rounded-full bg-orange-100 text-center text-[11px] leading-4 font-medium" aria-label={`Đã bán ${it.sold}/${it.quota}`}>
                  <span className="absolute inset-y-0 left-0 bg-orange-400" style={{ width: `${pct}%` }} />
                  <span className="relative">{it.sold >= it.quota ? "Hết suất" : `Đã bán ${it.sold}/${it.quota}`}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
