"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";

export function QuestionForm({ productId, slug }: { productId: string; slug: string }) {
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return <p className="text-sm text-emerald-700" role="status">Đã gửi câu hỏi. Câu hỏi sẽ hiển thị khi ShopNow trả lời.</p>;
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/api/questions", { method: "POST", body: { productId, content } });
          setSent(true);
        } catch (err) {
          if (err instanceof ApiError && err.code === "UNAUTHENTICATED") setNeedLogin(true);
          else toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="ask" className="text-sm font-medium">Đặt câu hỏi về sản phẩm</label>
      <Textarea id="ask" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Ví dụ: Máy có hỗ trợ 2 SIM không?" maxLength={1000} />
      {needLogin && (
        <p className="text-sm">
          Vui lòng <Link className="text-primary underline" href={`/dang-nhap?callbackUrl=/san-pham/${slug}%23hoi-dap`}>đăng nhập</Link> để đặt câu hỏi.
        </p>
      )}
      <Button type="submit" size="sm" disabled={busy || content.trim().length < 10}>{busy && <Loader2 className="animate-spin" />} Gửi câu hỏi</Button>
    </form>
  );
}
