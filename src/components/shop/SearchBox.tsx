"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { ProductImage } from "@/components/common/ProductImage";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

type Suggestion = { name: string; slug: string; price: number; imageUrl: string | null };

/** Ô tìm kiếm có gợi ý khi gõ (≥ 2 ký tự, debounce 300ms) — FE-11 */
export function SearchBox({ className }: { className?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const wrapRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/products/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const json = (await res.json()) as { data?: Suggestion[] };
        setItems(json.data ?? []);
        setActive(-1);
      } catch {
        /* bị hủy hoặc lỗi mạng: bỏ qua */
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const showList = open && q.trim().length >= 2;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    if (active >= 0 && items[active]) return router.push(`/san-pham/${items[active].slug}`);
    const term = q.trim();
    if (term) router.push(`/tim-kiem?q=${encodeURIComponent(term)}`);
  }

  return (
    <form ref={wrapRef} onSubmit={onSubmit} role="search" className={cn("relative", className)}>
      <label htmlFor={`${listId}-input`} className="sr-only">
        Tìm kiếm sản phẩm
      </label>
      <input
        id={`${listId}-input`}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!showList || !items.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Bạn cần tìm gì? (vd: iphone 16, laptop gaming)"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="h-10 w-full rounded-lg border border-input bg-surface pr-10 pl-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
      />
      <button
        type="submit"
        aria-label="Tìm kiếm"
        className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
      </button>

      {showList && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border bg-popover shadow-lg">
          <ul id={listId} role="listbox">
            {items.map((s, i) => (
              <li key={s.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                <Link
                  href={`/san-pham/${s.slug}`}
                  onClick={() => setOpen(false)}
                  className={cn("flex items-center gap-3 px-3 py-2 hover:bg-muted", i === active && "bg-muted")}
                >
                  <ProductImage src={s.imageUrl} alt="" sizes="40px" className="size-10 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-sm">{s.name}</span>
                  <span className="text-sm font-semibold text-sale">{formatVND(s.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!loading && items.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">Không tìm thấy sản phẩm phù hợp</p>
          ) : (
            <button type="submit" className="w-full border-t px-3 py-2 text-left text-sm text-primary hover:bg-muted">
              Xem tất cả kết quả cho “{q.trim()}”
            </button>
          )}
        </div>
      )}
    </form>
  );
}
