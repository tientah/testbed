"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/shop/ProductCard";
import type { ProductCardData } from "@/lib/catalog-types";

const KEY = "recentlyViewed";
const MAX = 12;

function readIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** Ghi nhận sản phẩm đang xem và hiện các sản phẩm đã xem trước đó (lưu trên trình duyệt) — FE-15 */
export function RecentlyViewed({ currentId }: { currentId?: string }) {
  const [items, setItems] = useState<ProductCardData[]>([]);

  useEffect(() => {
    const ids = readIds();
    const others = ids.filter((id) => id !== currentId);
    if (currentId) localStorage.setItem(KEY, JSON.stringify([currentId, ...others].slice(0, MAX)));
    if (!others.length) return;
    fetch(`/api/products?ids=${others.slice(0, 10).join(",")}`)
      .then((r) => r.json())
      .then((j: { data?: ProductCardData[] }) => setItems(j.data ?? []))
      .catch(() => {});
  }, [currentId]);

  if (!items.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Sản phẩm đã xem</h2>
      <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {items.map((p) => (
          <li key={p.id} className="w-[46%] shrink-0 sm:w-[31%] lg:w-[19%]">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
