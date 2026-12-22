"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export async function uploadCustomerImage(file: File, folder: "reviews" | "returns"): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder);
  const res = await fetch("/api/uploads", { method: "POST", body: fd });
  const json = (await res.json()) as { data?: { url: string }; error?: { message: string } };
  if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Tải ảnh thất bại");
  return json.data.url;
}

export function CustomerImagePicker({ value, onChange, folder, max = 5 }: { value: string[]; onChange: (v: string[]) => void; folder: "reviews" | "returns"; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      {value.map((u) => (
        <div key={u} className="relative">
          <ProductImage src={u} alt="" sizes="64px" className="size-16" />
          <button type="button" aria-label="Bỏ ảnh" onClick={() => onChange(value.filter((x) => x !== u))} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background"><X className="size-3" /></button>
        </div>
      ))}
      {value.length < max && (
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="grid size-16 place-items-center rounded-lg border border-dashed text-muted-foreground hover:border-primary" aria-label="Thêm ảnh">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try {
            onChange([...value, await uploadCustomerImage(f, folder)]);
          } catch (err) {
            toast.error(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

const LABELS = ["", "Rất tệ", "Tệ", "Bình thường", "Tốt", "Tuyệt vời"];

export function ReviewButton({ orderItemId, productName }: { orderItemId: string; productName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Viết đánh giá</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đánh giá {productName}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div role="radiogroup" aria-label="Số sao" className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" role="radio" aria-checked={rating === s} aria-label={`${s} sao`} onClick={() => setRating(s)}>
                  <Star className={cn("size-8", s <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
                </button>
              ))}
              <span className="ml-2 text-sm text-muted-foreground">{LABELS[rating]}</span>
            </div>
            <Textarea aria-label="Nội dung đánh giá" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Chia sẻ trải nghiệm của bạn (tối thiểu 10 ký tự)" maxLength={2000} rows={4} />
            <CustomerImagePicker folder="reviews" value={images} onChange={setImages} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button
              disabled={busy || content.trim().length < 10}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("/api/reviews", { method: "POST", body: { orderItemId, rating, content, images } });
                  toast.success("Cảm ơn bạn! Đánh giá sẽ hiển thị sau khi được duyệt.");
                  setOpen(false);
                  router.refresh();
                } catch (e) {
                  toast.error(errorMessage(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Gửi đánh giá
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
