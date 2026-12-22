"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/common/ProductImage";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

async function upload(file: File, folder: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", folder);
  const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
  const json = (await res.json()) as { data?: { url: string }; error?: { message: string } };
  if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Upload thất bại");
  return json.data.url;
}

/** Một ảnh (logo, ảnh danh mục, ảnh biến thể) */
export function SingleImageInput({ value, onChange, folder = "products", label = "Chọn ảnh" }: { value: string | null; onChange: (url: string | null) => void; folder?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <ProductImage src={value} alt="" sizes="64px" className="size-16 shrink-0 border" />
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
            onChange(await upload(f, folder));
          } catch (err) {
            toast.error(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />} {label}
      </Button>
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
          Bỏ ảnh
        </Button>
      )}
    </div>
  );
}

/** Nhiều ảnh: upload, sắp xếp, ảnh đầu tiên là ảnh đại diện (NF-06) */
export function ImageListInput({ value, onChange, folder = "products" }: { value: { url: string; alt: string | null }[]; onChange: (v: { url: string; alt: string | null }[]) => void; folder?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {value.map((img, i) => (
          <li key={img.url} className={cn("relative space-y-1 rounded-lg border p-1.5", i === 0 && "border-primary ring-1 ring-primary")}>
            <ProductImage src={img.url} alt={img.alt ?? ""} sizes="120px" />
            {i === 0 && (
              <span className="absolute top-2 left-2 flex items-center gap-0.5 rounded bg-primary px-1 text-[10px] text-primary-foreground">
                <Star className="size-3" /> Đại diện
              </span>
            )}
            <div className="flex justify-between">
              <span className="flex">
                <Button type="button" variant="ghost" size="icon-xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên trước">
                  <ArrowUp />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Ra sau">
                  <ArrowDown />
                </Button>
              </span>
              <Button type="button" variant="ghost" size="icon-xs" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Xóa ảnh">
                <X />
              </Button>
            </div>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="grid aspect-square w-full place-items-center rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:border-primary hover:text-primary"
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <span className="flex flex-col items-center gap-1"><ImagePlus className="size-5" /> Thêm ảnh</span>}
          </button>
        </li>
      </ul>
      <input
        ref={ref}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          setBusy(files.length);
          const added: { url: string; alt: null }[] = [];
          for (const f of files) {
            try {
              added.push({ url: await upload(f, folder), alt: null });
            } catch (err) {
              toast.error(`${f.name}: ${errorMessage(err)}`);
            }
          }
          setBusy(0);
          onChange([...value, ...added]);
        }}
      />
      <p className="text-xs text-muted-foreground">JPG, PNG, WEBP tối đa 5MB/ảnh. Ảnh được tự thu nhỏ và chuyển sang WEBP. Ảnh đầu tiên là ảnh đại diện.</p>
    </div>
  );
}
