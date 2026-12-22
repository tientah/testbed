"use client";

import { useState } from "react";
import { SlidersHorizontal, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { CategoryFilters, FilterGroup } from "@/lib/catalog-types";
import { formatVNDCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useQueryUpdate } from "./use-query-update";

const paramKey = (g: FilterGroup) => (g.kind === "brand" ? "brand" : g.kind === "spec" ? `spec.${g.key}` : `opt.${g.key}`);

const PRICE_PRESETS = [
  { label: "Dưới 5 triệu", min: null, max: 5_000_000 },
  { label: "5 – 10 triệu", min: 5_000_000, max: 10_000_000 },
  { label: "10 – 20 triệu", min: 10_000_000, max: 20_000_000 },
  { label: "20 – 30 triệu", min: 20_000_000, max: 30_000_000 },
  { label: "Trên 30 triệu", min: 30_000_000, max: null },
];

function FilterBody({ filters }: { filters: CategoryFilters }) {
  const { searchParams, update, toggleInList, clearAll, pending } = useQueryUpdate();
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const selected = (key: string) => (searchParams.get(key) ?? "").split(",").filter(Boolean);
  const activePreset = (p: (typeof PRICE_PRESETS)[number]) =>
    (searchParams.get("minPrice") ?? "") === (p.min?.toString() ?? "") &&
    (searchParams.get("maxPrice") ?? "") === (p.max?.toString() ?? "");

  return (
    <div className={cn("space-y-5 text-sm transition-opacity", pending && "pointer-events-none opacity-60")}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Bộ lọc</h2>
        <button type="button" onClick={clearAll} className="text-xs text-primary hover:underline">
          Xóa tất cả
        </button>
      </div>

      <section className="space-y-2">
        <h3 className="font-medium">Tình trạng</h3>
        {[
          ["inStock", "Còn hàng"],
          ["onSale", "Đang giảm giá"],
        ].map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-2">
            <Checkbox checked={searchParams.get(k) === "1"} onCheckedChange={(c) => update({ [k]: c ? "1" : null })} />
            {label}
          </label>
        ))}
      </section>

      <section className="space-y-2">
        <h3 className="font-medium">Mức giá</h3>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() =>
                activePreset(p)
                  ? update({ minPrice: null, maxPrice: null })
                  : update({ minPrice: p.min?.toString() ?? null, maxPrice: p.max?.toString() ?? null })
              }
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs",
                activePreset(p) ? "border-primary bg-primary/10 text-primary" : "hover:border-primary",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            update({ minPrice: minPrice || null, maxPrice: maxPrice || null });
          }}
        >
          <input
            inputMode="numeric"
            placeholder={formatVNDCompact(filters.priceRange.min)}
            aria-label="Giá từ"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ""))}
            className="h-8 w-full min-w-0 rounded-md border px-2"
          />
          <span>–</span>
          <input
            inputMode="numeric"
            placeholder={formatVNDCompact(filters.priceRange.max)}
            aria-label="Giá đến"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ""))}
            className="h-8 w-full min-w-0 rounded-md border px-2"
          />
          <Button type="submit" size="sm" variant="outline">
            Áp dụng
          </Button>
        </form>
      </section>

      {filters.groups.map((g) => {
        const key = paramKey(g);
        const chosen = selected(key);
        return (
          <section key={key} className="space-y-2">
            <h3 className="font-medium">
              {g.label}
              {g.kind === "spec" && g.unit ? <span className="font-normal text-muted-foreground"> ({g.unit})</span> : null}
            </h3>
            <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {g.options.map((o) => (
                <li key={o.value}>
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox checked={chosen.includes(o.value)} onCheckedChange={() => toggleInList(key, o.value)} />
                    <span className="flex-1">{o.label}</span>
                    <span className="text-xs text-muted-foreground">{o.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="space-y-2">
        <h3 className="font-medium">Đánh giá</h3>
        {[4, 3].map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={searchParams.get("rating") === String(r)}
              onCheckedChange={(c) => update({ rating: c ? String(r) : null })}
            />
            <span className="flex items-center gap-1">
              Từ {r} <Star className="size-3.5 text-amber-400" fill="currentColor" aria-hidden /> trở lên
            </span>
          </label>
        ))}
      </section>
    </div>
  );
}

export function FilterPanel({ filters }: { filters: CategoryFilters }) {
  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border bg-card p-4">
        <FilterBody filters={filters} />
      </div>
    </aside>
  );
}

export function FilterSheet({ filters, activeCount }: { filters: CategoryFilters; activeCount: number }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="lg:hidden">
          <SlidersHorizontal /> Lọc{activeCount ? ` (${activeCount})` : ""}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">Bộ lọc</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-6">
          <FilterBody filters={filters} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
