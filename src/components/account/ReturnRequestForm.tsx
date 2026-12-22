"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/common/ProductImage";
import { QuantityInput } from "@/components/common/QuantityInput";
import { CustomerImagePicker } from "@/components/shop/interaction/ReviewDialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { formatVND } from "@/lib/format";
import { RETURN_REASONS } from "@/lib/validators/returns";

type Item = { id: string; productName: string; variantName: string; imageUrl: string | null; remaining: number; trackSerial: boolean; serials: { id: string; serial: string }[]; refundPerUnit: number };

export function ReturnRequestForm({ orderCode, items }: { orderCode: string; items: Item[] }) {
  const router = useRouter();
  const [type, setType] = useState<"REFUND" | "EXCHANGE">("EXCHANGE");
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [serials, setSerials] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const picked = items
    .map((it) => (it.trackSerial ? { it, n: serials[it.id]?.length ?? 0 } : { it, n: qty[it.id] ?? 0 }))
    .filter((x) => x.n > 0);
  const estimate = picked.reduce((s, x) => s + x.it.refundPerUnit * x.n, 0);

  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await api<{ code: string }>("/api/me/returns", {
            method: "POST",
            body: { orderCode, type, reason, description, images, items: picked.map(({ it, n }) => ({ orderItemId: it.id, quantity: n, serialIds: it.trackSerial ? serials[it.id] : undefined })) },
          });
          toast.success(`Đã gửi yêu cầu ${r.code}`);
          router.push("/tai-khoan/doi-tra");
          router.refresh();
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">1. Chọn sản phẩm cần đổi/trả</legend>
        <ul className="divide-y rounded-xl border">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <ProductImage src={it.imageUrl} alt="" sizes="48px" className="size-12" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{it.productName}</p>
                <p className="text-xs text-muted-foreground">{it.variantName} · còn trả được {it.trackSerial ? it.serials.length : it.remaining}</p>
              </div>
              {it.trackSerial ? (
                <div className="flex flex-wrap gap-2">
                  {it.serials.map((s) => (
                    <label key={s.id} className="flex items-center gap-1 rounded border px-2 py-1 font-mono text-xs">
                      <input
                        type="checkbox"
                        checked={serials[it.id]?.includes(s.id) ?? false}
                        onChange={(e) => setSerials((m) => ({ ...m, [it.id]: e.target.checked ? [...(m[it.id] ?? []), s.id] : (m[it.id] ?? []).filter((x) => x !== s.id) }))}
                      />
                      {s.serial}
                    </label>
                  ))}
                  {it.serials.length === 0 && <span className="text-xs text-muted-foreground">Không còn serial trả được</span>}
                </div>
              ) : it.remaining > 0 ? (
                <QuantityInput value={qty[it.id] ?? 0} min={0} max={it.remaining} onChange={(n) => setQty((m) => ({ ...m, [it.id]: n }))} />
              ) : (
                <span className="text-xs text-muted-foreground">Đã trả hết</span>
              )}
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">2. Hình thức</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name="type" checked={type === "EXCHANGE"} onChange={() => setType("EXCHANGE")} /> Đổi sản phẩm mới cùng phiên bản</label>
          <label className="flex items-center gap-2"><input type="radio" name="type" checked={type === "REFUND"} onChange={() => setType("REFUND")} /> Trả hàng, hoàn tiền</label>
        </div>
        {type === "REFUND" && picked.length > 0 && <p className="text-sm">Số tiền dự kiến hoàn (chưa gồm phí ship): <strong>{formatVND(estimate)}</strong></p>}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">3. Lý do</legend>
        <label htmlFor="rr-reason" className="sr-only">Lý do</label>
        <select id="rr-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm">
          {RETURN_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
        <Textarea aria-label="Mô tả chi tiết" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả tình trạng sản phẩm (không bắt buộc)" maxLength={2000} />
        <p className="text-sm text-muted-foreground">Ảnh chụp sản phẩm / lỗi (tối đa 6):</p>
        <CustomerImagePicker folder="returns" value={images} onChange={setImages} max={6} />
      </fieldset>

      <Button type="submit" disabled={busy || picked.length === 0}>{busy && <Loader2 className="animate-spin" />} Gửi yêu cầu</Button>
    </form>
  );
}
