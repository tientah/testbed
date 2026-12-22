"use client";

import { SORT_OPTIONS } from "@/lib/validators/product-query";
import { cn } from "@/lib/utils";
import { useQueryUpdate } from "./use-query-update";

export function SortBar() {
  const { searchParams, update } = useQueryUpdate();
  const current = searchParams.get("sort") ?? "bestseller";
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm" role="group" aria-label="Sắp xếp">
      <span className="text-muted-foreground">Sắp xếp:</span>
      {SORT_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={current === o.value}
          onClick={() => update({ sort: o.value === "bestseller" ? null : o.value })}
          className={cn(
            "rounded-full border px-3 py-1",
            current === o.value ? "border-primary bg-primary/10 font-medium text-primary" : "bg-card hover:border-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
