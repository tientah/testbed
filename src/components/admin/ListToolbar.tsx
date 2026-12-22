"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToolbarFilter = { key: string; label: string; options: { value: string; label: string }[] };

/** Ô tìm kiếm + bộ lọc dạng select, ghi vào query string (phân trang ở server) */
export function ListToolbar({
  searchPlaceholder,
  filters = [],
  dateRange,
}: {
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  dateRange?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();

  const push = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  };

  const sel = "h-9 rounded-lg border border-input bg-background px-2 text-sm";
  return (
    <div className={cn("mb-4 flex flex-wrap items-center gap-2", pending && "opacity-60")}>
      {searchPlaceholder !== undefined && (
        <form
          className="relative min-w-56 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            push({ q: q.trim() || null });
          }}
        >
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            aria-label="Tìm kiếm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm"
          />
        </form>
      )}
      {filters.map((f) => (
        <select key={f.key} aria-label={f.label} className={sel} value={sp.get(f.key) ?? ""} onChange={(e) => push({ [f.key]: e.target.value || null })}>
          <option value="">{f.label}: tất cả</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      {dateRange && (
        <>
          <input type="date" aria-label="Từ ngày" className={sel} value={sp.get("from") ?? ""} onChange={(e) => push({ from: e.target.value || null })} />
          <span className="text-muted-foreground">–</span>
          <input type="date" aria-label="Đến ngày" className={sel} value={sp.get("to") ?? ""} onChange={(e) => push({ to: e.target.value || null })} />
        </>
      )}
    </div>
  );
}
