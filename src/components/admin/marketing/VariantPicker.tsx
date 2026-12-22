"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";

export type FoundVariant = { id: string; productId: string; sku: string; name: string; productName: string; price: number };

/** Ô tìm biến thể theo tên / SKU */
export function VariantPicker({ onPick, placeholder = "Tìm sản phẩm theo tên hoặc SKU…" }: { onPick: (v: FoundVariant) => void; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<FoundVariant[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => api<FoundVariant[]>(`/api/admin/variants/search?q=${encodeURIComponent(term)}`).then(setFound, () => {}), 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative">
      <input aria-label="Tìm sản phẩm" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="h-9 w-full rounded-md border bg-background px-3 text-sm" />
      {q.trim().length >= 2 && found.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover text-sm shadow">
          {found.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-muted"
                onClick={() => {
                  onPick(v);
                  setQ("");
                  setFound([]);
                }}
              >
                {v.productName} <span className="text-muted-foreground">({v.name}) · {v.sku} · {v.price.toLocaleString("vi-VN")}đ</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
