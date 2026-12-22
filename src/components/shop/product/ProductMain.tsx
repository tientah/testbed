"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { BadgeCheck, Loader2, RefreshCcw, ShieldCheck, ShoppingCart, Truck } from "lucide-react";
import { Countdown } from "@/components/common/Countdown";
import { Price } from "@/components/common/Price";
import { ProductImage } from "@/components/common/ProductImage";
import { QuantityInput } from "@/components/common/QuantityInput";
import { RatingStars } from "@/components/common/RatingStars";
import { useCart } from "@/components/shop/cart/CartProvider";
import { Button } from "@/components/ui/button";
import type { ProductDetail, ProductVariantView } from "@/lib/catalog-types";
import { LIMITS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const LOW_STOCK = 5;

function pickInitial(product: ProductDetail, sku: string | null): ProductVariantView {
  return (
    product.variants.find((v) => v.sku === sku) ??
    product.variants.find((v) => v.isDefault && v.available > 0) ??
    product.variants.find((v) => v.available > 0) ??
    product.variants[0]
  );
}

/** Ảnh + chọn biến thể + giá + tồn kho + thêm vào giỏ — FE-12, FE-13 */
export function ProductMain({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart } = useCart();
  const [variant, setVariant] = useState(() => pickInitial(product, searchParams.get("v")));
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);
  const [imageIdx, setImageIdx] = useState(0);

  const images = useMemo(() => {
    const list = product.images.map((i) => ({ url: i.url, alt: i.alt ?? product.name }));
    if (variant.imageUrl && !list.some((i) => i.url === variant.imageUrl)) list.unshift({ url: variant.imageUrl, alt: variant.name });
    return list;
  }, [product.images, product.name, variant.imageUrl, variant.name]);
  const shownImage = images[Math.min(imageIdx, images.length - 1)];

  const pre = product.preorder;
  const maxQty = pre ? LIMITS.maxQtyPerVariantPerOrder : Math.min(LIMITS.maxQtyPerVariantPerOrder, variant.available, variant.flashSale?.remaining ?? Infinity);
  const soldOut = !pre && variant.available === 0;

  function selectValue(optionIndex: number, valueId: string) {
    const wanted = product.options.map((o, i) => (i === optionIndex ? valueId : variant.optionValueIds.find((id) => o.values.some((v) => v.id === id))));
    // Ưu tiên biến thể khớp nhiều lựa chọn nhất, còn hàng trước
    const scored = product.variants
      .filter((v) => v.optionValueIds.includes(valueId))
      .map((v) => ({ v, score: wanted.filter((id) => id && v.optionValueIds.includes(id)).length * 2 + (v.available > 0 ? 1 : 0) }))
      .sort((a, b) => b.score - a.score);
    const next = scored[0]?.v;
    if (!next) return;
    setVariant(next);
    setQty(1);
    if (next.imageUrl) setImageIdx(0);
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("v", next.sku);
    router.replace(`?${sp.toString()}`, { scroll: false });
  }

  /** Giá trị này có kết hợp được với các lựa chọn hiện tại không */
  function valueState(optionIndex: number, valueId: string): "ok" | "soldout" | "none" {
    const others = product.options
      .map((o, i) => (i === optionIndex ? null : variant.optionValueIds.find((id) => o.values.some((v) => v.id === id))))
      .filter((x): x is string => !!x);
    const match = product.variants.find((v) => v.optionValueIds.includes(valueId) && others.every((id) => v.optionValueIds.includes(id)));
    if (!match) return "none";
    return match.available > 0 || product.preorder ? "ok" : "soldout";
  }

  async function onAdd(buyNow: boolean) {
    setBusy(buyNow ? "buy" : "add");
    const ok = await addToCart(variant.id, qty, { openDrawer: !buyNow });
    setBusy(null);
    if (ok && buyNow) router.push("/gio-hang");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-3">
        <ProductImage src={shownImage?.url ?? null} alt={shownImage?.alt ?? product.name} sizes="(min-width: 1024px) 45vw, 100vw" priority className="border" />
        {images.length > 1 && (
          <ul className="flex gap-2 overflow-x-auto">
            {images.map((img, i) => (
              <li key={img.url}>
                <button
                  type="button"
                  onClick={() => setImageIdx(i)}
                  aria-label={`Ảnh ${i + 1}`}
                  aria-current={i === imageIdx}
                  className={cn("rounded-lg border-2", i === imageIdx ? "border-primary" : "border-transparent")}
                >
                  <ProductImage src={img.url} alt="" sizes="64px" className="size-16" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-xl font-bold sm:text-2xl">{product.name}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <RatingStars value={product.ratingAvg} count={product.ratingCount} />
            {product.soldCount > 0 && <span>Đã bán {product.soldCount.toLocaleString("vi-VN")}</span>}
            <span>SKU: {variant.sku}</span>
          </div>
        </div>

        {variant.flashSale && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2 text-sm font-semibold text-white">
            <span>⚡ {variant.flashSale.name}</span>
            <span>Kết thúc sau <Countdown to={variant.flashSale.endsAt} className="font-mono" /> · còn {variant.flashSale.remaining} suất</span>
          </div>
        )}
        <div className={cn("bg-surface p-4", variant.flashSale ? "-mt-5 rounded-b-xl" : "rounded-xl")}>
          <Price price={variant.price} compareAtPrice={variant.compareAtPrice} size="lg" />
        </div>
        {pre && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Sản phẩm <strong>đặt trước</strong>{pre.eta ? <> — dự kiến có hàng {new Date(pre.eta).toLocaleDateString("vi-VN")}</> : null}. Cọc{" "}
            {pre.depositType === "PERCENT" ? `${pre.depositValue}% giá trị đơn` : pre.depositType === "FIXED" && pre.depositValue ? `${pre.depositValue.toLocaleString("vi-VN")}₫/chiếc` : "toàn bộ giá trị đơn"} qua VNPay/MoMo, phần còn lại thanh toán khi nhận hàng.
          </p>
        )}

        {product.options.map((o, oi) => {
          const currentId = variant.optionValueIds.find((id) => o.values.some((v) => v.id === id));
          return (
            <fieldset key={o.id} className="space-y-2">
              <legend className="mb-2 text-sm font-medium">
                {o.name}: <span className="font-normal text-muted-foreground">{o.values.find((v) => v.id === currentId)?.value}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {o.values.map((val) => {
                  const state = valueState(oi, val.id);
                  const active = val.id === currentId;
                  return (
                    <button
                      key={val.id}
                      type="button"
                      aria-pressed={active}
                      disabled={state === "none" && !product.variants.some((v) => v.optionValueIds.includes(val.id))}
                      onClick={() => selectValue(oi, val.id)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition",
                        active ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary" : "hover:border-primary",
                        state !== "ok" && !active && "text-muted-foreground",
                        state === "soldout" && "line-through decoration-muted-foreground/60",
                        "disabled:cursor-not-allowed disabled:opacity-40",
                      )}
                    >
                      {val.colorHex && <span className="size-4 rounded-full border" style={{ backgroundColor: val.colorHex }} aria-hidden />}
                      {val.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <div className="space-y-3">
          <p className="text-sm" aria-live="polite">
            {pre ? (
              <span className="font-medium text-amber-700">Nhận đặt trước</span>
            ) : soldOut ? (
              <span className="font-medium text-destructive">Tạm hết hàng</span>
            ) : variant.available <= LOW_STOCK ? (
              <span className="font-medium text-orange-600">Chỉ còn {variant.available} sản phẩm</span>
            ) : (
              <span className="font-medium text-emerald-600">Còn hàng</span>
            )}
          </p>
          {!soldOut && (
            <div className="flex items-center gap-3 text-sm">
              <span>Số lượng</span>
              <QuantityInput value={Math.min(qty, maxQty)} max={maxQty} onChange={setQty} />
              {maxQty === LIMITS.maxQtyPerVariantPerOrder && (
                <span className="text-xs text-muted-foreground">Tối đa {maxQty} / đơn</span>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:max-w-md">
            <Button size="lg" variant="outline" disabled={soldOut || !!busy} onClick={() => onAdd(false)} className="h-12">
              {busy === "add" ? <Loader2 className="animate-spin" /> : <ShoppingCart />} Thêm vào giỏ
            </Button>
            <Button size="lg" disabled={soldOut || !!busy} onClick={() => onAdd(true)} className="h-12">
              {busy === "buy" && <Loader2 className="animate-spin" />} {pre ? "Đặt trước" : "Mua ngay"}
            </Button>
          </div>
          {!pre && !soldOut && variant.price >= 3_000_000 && (
            <Link href={`/tra-gop?sku=${encodeURIComponent(variant.sku)}`} className="inline-block text-sm font-medium text-primary hover:underline">
              Mua trả góp 0% — chỉ cần CCCD →
            </Link>
          )}
        </div>

        <ul className="grid gap-2 rounded-xl border p-4 text-sm sm:grid-cols-2">
          <li className="flex items-center gap-2">
            <BadgeCheck className="size-5 text-primary" aria-hidden /> Hàng chính hãng {product.brand.name}
          </li>
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" aria-hidden /> Bảo hành {product.warrantyMonths} tháng
          </li>
          <li className="flex items-center gap-2">
            <RefreshCcw className="size-5 text-primary" aria-hidden /> Đổi trả 7 ngày nếu lỗi
          </li>
          <li className="flex items-center gap-2">
            <Truck className="size-5 text-primary" aria-hidden /> Miễn phí giao đơn từ 500.000₫
          </li>
        </ul>
      </div>
    </div>
  );
}
