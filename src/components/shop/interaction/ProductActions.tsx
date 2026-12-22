"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GitCompareArrows, Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const COMPARE_KEY = "compareIds";
const MAX_COMPARE = 4;

export function readCompare(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(COMPARE_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}
export function writeCompare(ids: string[]) {
  localStorage.setItem(COMPARE_KEY, JSON.stringify(ids.slice(0, MAX_COMPARE)));
}

/** Yêu thích (FE-44) + So sánh (FE-24) */
export function ProductActions({ productId }: { productId: string }) {
  const router = useRouter();
  const [liked, setLiked] = useState(false);
  const [inCompare, setInCompare] = useState(false);

  useEffect(() => {
    api<string[]>("/api/me/wishlist").then((ids) => setLiked(ids.includes(productId)), () => {});
    // localStorage chỉ có ở client → đọc sau khi mount
    queueMicrotask(() => setInCompare(readCompare().includes(productId)));
  }, [productId]);

  async function toggleLike() {
    const next = !liked;
    setLiked(next);
    try {
      await api(`/api/me/wishlist/${productId}`, { method: next ? "PUT" : "DELETE" });
      toast.success(next ? "Đã thêm vào yêu thích" : "Đã bỏ khỏi yêu thích");
    } catch (e) {
      setLiked(!next);
      if (e instanceof ApiError && e.code === "UNAUTHENTICATED") {
        router.push(`/dang-nhap?callbackUrl=${encodeURIComponent(location.pathname)}`);
        return;
      }
      toast.error(errorMessage(e));
    }
  }

  function toggleCompare() {
    const ids = readCompare();
    if (inCompare) {
      writeCompare(ids.filter((x) => x !== productId));
      setInCompare(false);
      return;
    }
    if (ids.length >= MAX_COMPARE) return toast.error(`Chỉ so sánh tối đa ${MAX_COMPARE} sản phẩm`);
    const next = [...ids, productId];
    writeCompare(next);
    setInCompare(true);
    toast.success(`Đã thêm vào so sánh (${next.length})`, { action: { label: "Xem so sánh", onClick: () => router.push(`/so-sanh?ids=${next.join(",")}`) } });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" aria-pressed={liked} onClick={toggleLike}>
        <Heart className={cn(liked && "fill-red-500 text-red-500")} /> {liked ? "Đã yêu thích" : "Yêu thích"}
      </Button>
      <Button type="button" variant="outline" size="sm" aria-pressed={inCompare} onClick={toggleCompare}>
        <GitCompareArrows /> {inCompare ? "Bỏ so sánh" : "So sánh"}
      </Button>
      {inCompare && <Button asChild variant="link" size="sm"><Link href="/so-sanh">Xem so sánh</Link></Button>}
    </div>
  );
}
