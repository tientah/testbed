"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { readCompare, writeCompare } from "./ProductActions";

/** /so-sanh không có ?ids → lấy danh sách đã lưu trên trình duyệt */
export function CompareFromStorage() {
  const router = useRouter();
  useEffect(() => {
    const ids = readCompare();
    if (ids.length) router.replace(`/so-sanh?ids=${ids.join(",")}`);
  }, [router]);
  return null;
}

export function RemoveFromCompare({ id, ids }: { id: string; ids: string[] }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-xs text-muted-foreground hover:text-destructive"
      onClick={() => {
        const next = ids.filter((x) => x !== id);
        writeCompare(next);
        router.replace(next.length ? `/so-sanh?ids=${next.join(",")}` : "/so-sanh?ids=");
      }}
    >
      ✕ Bỏ khỏi so sánh
    </button>
  );
}
