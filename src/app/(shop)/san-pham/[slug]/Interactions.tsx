/** Khối đánh giá + hỏi đáp trên trang sản phẩm (server component) */
import Link from "next/link";
import { ProductImage } from "@/components/common/ProductImage";
import { RatingStars } from "@/components/common/RatingStars";
import { QuestionForm } from "@/components/shop/interaction/QuestionForm";
import { formatDate } from "@/lib/format";
import { formatVND } from "@/lib/format";
import { combosForProduct } from "@/server/services/promotion.service";
import { getProductQuestions, getProductReviews } from "@/server/services/review.service";

export async function ReviewsSection({ productId, slug, ratingAvg, ratingCount, page }: { productId: string; slug: string; ratingAvg: number; ratingCount: number; page: number }) {
  const r = await getProductReviews(productId, page);
  return (
    <section id="danh-gia" aria-labelledby="reviews-title" className="scroll-mt-24 rounded-xl border bg-card p-4 sm:p-6">
      <h2 id="reviews-title" className="mb-4 text-lg font-bold">Đánh giá sản phẩm</h2>
      {r.total === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có đánh giá. Mua hàng và nhận hàng thành công để là người đầu tiên đánh giá.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          <div className="space-y-2">
            <p className="text-4xl font-bold">{ratingAvg.toFixed(1)}<span className="text-base font-normal text-muted-foreground">/5</span></p>
            <RatingStars value={ratingAvg} count={ratingCount} />
            <ul className="space-y-1 text-xs">
              {r.distribution.map((d) => (
                <li key={d.star} className="flex items-center gap-2">
                  <span className="w-8">{d.star} ★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded bg-muted"><span className="block h-full bg-amber-400" style={{ width: `${r.total ? (d.count / r.total) * 100 : 0}%` }} /></span>
                  <span className="w-6 text-right text-muted-foreground">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <ul className="divide-y">
              {r.items.map((it) => (
                <li key={it.id} className="space-y-1.5 py-3 text-sm">
                  <div className="flex items-center gap-2"><strong>{it.author}</strong><RatingStars value={it.rating} /><span className="text-xs text-muted-foreground">{formatDate(it.createdAt)}</span></div>
                  <p className="whitespace-pre-wrap">{it.content}</p>
                  {it.images.length > 0 && <div className="flex gap-2">{it.images.map((u) => <a key={u} href={u} target="_blank"><ProductImage src={u} alt="Ảnh khách hàng chụp" sizes="64px" className="size-16" /></a>)}</div>}
                  {it.reply && <p className="rounded-lg bg-surface p-2 text-xs"><strong>ShopNow phản hồi:</strong> {it.reply}</p>}
                </li>
              ))}
            </ul>
            {r.totalPages > 1 && (
              <nav className="mt-2 flex gap-2 text-sm" aria-label="Trang đánh giá">
                {Array.from({ length: r.totalPages }, (_, i) => i + 1).map((n) => (
                  <Link key={n} scroll={false} href={`/san-pham/${slug}?rp=${n}#danh-gia`} aria-current={n === r.page ? "page" : undefined} className={n === r.page ? "font-bold text-primary" : "hover:text-primary"}>{n}</Link>
                ))}
              </nav>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export async function QuestionsSection({ productId, slug }: { productId: string; slug: string }) {
  const qs = await getProductQuestions(productId);
  return (
    <section id="hoi-dap" aria-labelledby="qa-title" className="scroll-mt-24 space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <h2 id="qa-title" className="text-lg font-bold">Hỏi đáp</h2>
      <QuestionForm productId={productId} slug={slug} />
      {qs.length > 0 && (
        <ul className="divide-y">
          {qs.map((q) => (
            <li key={q.id} className="space-y-1 py-3 text-sm">
              <p><strong>{q.author}:</strong> {q.content}</p>
              <p className="rounded-lg bg-surface p-2"><strong className="text-primary">ShopNow:</strong> {q.answer}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Combo mua kèm (FE-15): thêm sản phẩm phụ vào giỏ cùng sản phẩm này → tự giảm */
export async function ComboSection({ productId }: { productId: string }) {
  const items = await combosForProduct(productId);
  if (!items.length) return null;
  return (
    <section aria-labelledby="combo-title" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <h2 id="combo-title" className="mb-3 font-bold">Mua kèm giảm thêm</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <li key={it.productId}>
            <Link href={`/san-pham/${it.slug}`} className="flex gap-3 rounded-lg bg-card p-2 hover:shadow">
              <ProductImage src={it.image} alt={it.name} sizes="64px" className="size-16 shrink-0" />
              <span className="text-sm">
                <span className="line-clamp-2 font-medium">{it.name}</span>
                <span className="text-xs text-muted-foreground">từ {formatVND(it.price)}</span>
                <span className="block font-semibold text-sale">Giảm {formatVND(it.discount)} khi mua kèm</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Thêm cả hai sản phẩm vào giỏ, giảm giá được áp dụng tự động (không áp dụng cho sản phẩm đang flash sale).</p>
    </section>
  );
}
