"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api-client";
import { formatVND } from "@/lib/format";

type Result = { total: number; changes: number; errors: { line: number; message: string }[]; applied: boolean; preview: { sku: string; before: { price: number }; after: { price: number; compareAtPrice: number | null; isActive: boolean } }[] };

async function send(file: File, dryRun: boolean): Promise<Result> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("dryRun", dryRun ? "1" : "0");
  const res = await fetch("/api/admin/products/import-prices", { method: "POST", body: fd });
  const json = (await res.json()) as { data?: Result; error?: { message: string } };
  if (!res.ok || !json.data) throw new Error(json.error?.message ?? "Nhập file thất bại");
  return json.data;
}

/** Xuất / nhập bảng giá CSV (AD-15) */
export function PriceImport() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button asChild variant="outline"><a href="/api/admin/reports/export?type=prices"><Download /> Xuất bảng giá</a></Button>
      <Button variant="outline" onClick={() => ref.current?.click()}><Upload /> Nhập bảng giá</Button>
      <input ref={ref} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setBusy(true);
        try {
          setFile(f);
          setRes(await send(f, true));
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }} />
      <Dialog open={!!res} onOpenChange={(o) => !o && setRes(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Kiểm tra file bảng giá</DialogTitle></DialogHeader>
          {res && (
            <div className="space-y-2 text-sm">
              <p>{res.total} dòng · <strong>{res.changes}</strong> biến thể thay đổi · {res.errors.length} lỗi</p>
              {res.errors.length > 0 && (
                <ul className="max-h-40 overflow-auto rounded border border-destructive/40 p-2 text-destructive">
                  {res.errors.map((e) => <li key={e.line}>Dòng {e.line}: {e.message}</li>)}
                </ul>
              )}
              {res.preview.length > 0 && (
                <ul className="max-h-60 overflow-auto rounded border p-2">
                  {res.preview.map((c) => <li key={c.sku}><span className="font-mono">{c.sku}</span>: {formatVND(c.before.price)} → <strong>{formatVND(c.after.price)}</strong>{!c.after.isActive && " · ngừng bán"}</li>)}
                </ul>
              )}
              {res.errors.length > 0 && <p>Sửa các dòng lỗi rồi nhập lại (không áp dụng khi còn lỗi).</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRes(null)}>Đóng</Button>
            <Button disabled={busy || !res || res.errors.length > 0 || res.changes === 0} onClick={async () => {
              if (!file) return;
              setBusy(true);
              try {
                const r = await send(file, false);
                toast.success(`Đã cập nhật ${r.changes} biến thể`);
                setRes(null);
                router.refresh();
              } catch (err) {
                toast.error(errorMessage(err));
              } finally {
                setBusy(false);
              }
            }}>{busy && <Loader2 className="animate-spin" />} Áp dụng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
