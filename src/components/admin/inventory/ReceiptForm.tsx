"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { formatVND } from "@/lib/format";
import { parseSerialList, receiptInputSchema } from "@/lib/validators/admin-inventory";
import { Panel } from "../ui";

export type ReceiptLine = {
  variantId: string;
  sku: string;
  name: string;
  productName: string;
  trackSerial: boolean;
  stock: number;
  reserved: number;
  quantity: number;
  unitCost: number | null;
  reason: string | null;
  serialText: string;
};

type Found = { id: string; sku: string; name: string; productName: string; trackSerial: boolean; stock: number; reserved: number; costPrice: number | null };

const cell = "h-8 w-full rounded-md border border-input bg-transparent px-2 text-sm";

/** Phiếu nhập / điều chỉnh kho (AD-21). Lưu nháp → xác nhận (không sửa được sau khi xác nhận). */
export function ReceiptForm({
  receiptId,
  type,
  initial,
  suppliers,
}: {
  receiptId?: string;
  type: "IMPORT" | "ADJUSTMENT";
  initial?: { supplierId: string | null; note: string | null; lines: ReceiptLine[] };
  suppliers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(initial?.supplierId ?? "");
  const [supplierList, setSupplierList] = useState(suppliers);
  const [note, setNote] = useState(initial?.note ?? "");
  const [lines, setLines] = useState<ReceiptLine[]>(initial?.lines ?? []);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [busy, setBusy] = useState<"save" | "confirm" | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => {
      api<Found[]>(`/api/admin/variants/search?q=${encodeURIComponent(term)}`).then(setFound, () => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const add = (v: Found) => {
    if (lines.some((l) => l.variantId === v.id)) return toast.info("Biến thể đã có trong phiếu");
    setLines([...lines, { variantId: v.id, sku: v.sku, name: v.name, productName: v.productName, trackSerial: v.trackSerial, stock: v.stock, reserved: v.reserved, quantity: 1, unitCost: type === "IMPORT" ? v.costPrice : null, reason: null, serialText: "" }]);
    setQ("");
    setFound([]);
  };
  const setLine = (i: number, p: Partial<ReceiptLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));

  async function fillSerials(i: number) {
    const l = lines[i];
    const list = await api<{ serial: string }[]>(`/api/admin/variants/${l.variantId}/available-serials`);
    setLine(i, { serialText: list.slice(0, Math.abs(l.quantity)).map((s) => s.serial).join("\n") });
  }

  async function addSupplier() {
    const name = prompt("Tên nhà cung cấp mới");
    if (!name?.trim()) return;
    try {
      const s = await api<{ id: string; name: string }>("/api/admin/suppliers", { method: "POST", body: { name: name.trim() } });
      setSupplierList([...supplierList, s]);
      setSupplierId(s.id);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function save(): Promise<string | null> {
    const body = {
      type,
      supplierId: supplierId || null,
      note,
      items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, unitCost: l.unitCost, reason: l.reason, serials: l.trackSerial ? parseSerialList(l.serialText) : [] })),
    };
    const parsed = receiptInputSchema.safeParse(body);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Phiếu chưa hợp lệ");
      return null;
    }
    const r = await api<{ id: string }>(receiptId ? `/api/admin/stock-receipts/${receiptId}` : "/api/admin/stock-receipts", { method: receiptId ? "PATCH" : "POST", body: parsed.data });
    return r.id;
  }

  async function onSave(confirmAfter: boolean) {
    if (confirmAfter && !confirm("Xác nhận phiếu? Tồn kho sẽ được cập nhật và phiếu không sửa được nữa.")) return;
    setBusy(confirmAfter ? "confirm" : "save");
    try {
      const id = await save();
      if (!id) return;
      if (confirmAfter) {
        await api(`/api/admin/stock-receipts/${id}/confirm`, { method: "POST" });
        toast.success("Đã xác nhận phiếu, tồn kho đã cập nhật");
      } else toast.success("Đã lưu nháp");
      if (!receiptId) router.push(`/admin/phieu-nhap/${id}`);
      else router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const totalCost = lines.reduce((n, l) => n + (l.unitCost ?? 0) * Math.max(0, l.quantity), 0);

  return (
    <div className="space-y-4">
      <Panel>
        <div className="grid gap-3 sm:grid-cols-2">
          {type === "IMPORT" && (
            <div className="space-y-1.5">
              <Label htmlFor="r-sup">Nhà cung cấp</Label>
              <div className="flex gap-2">
                <select id="r-sup" className="h-10 flex-1 rounded-lg border border-input bg-transparent px-2.5 text-sm" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">— Không chọn —</option>
                  {supplierList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <Button type="button" variant="outline" onClick={addSupplier} aria-label="Thêm nhà cung cấp"><Plus /></Button>
              </div>
            </div>
          )}
          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="r-note">Ghi chú</Label>
            <Textarea id="r-note" rows={1} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      </Panel>

      <Panel title="Sản phẩm trong phiếu">
        <div className="relative mb-3">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input aria-label="Tìm sản phẩm để thêm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gõ tên sản phẩm hoặc SKU để thêm…" className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm" />
          {q.trim().length >= 2 && found.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover shadow-lg">
              {found.map((v) => (
                <li key={v.id}>
                  <button type="button" onClick={() => add(v)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted">
                    <span>{v.productName} <span className="text-muted-foreground">({v.name})</span>{v.trackSerial && <span className="ml-1 text-xs text-primary">· serial</span>}</span>
                    <span className="font-mono text-xs text-muted-foreground">{v.sku} · tồn {v.stock}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Chưa có dòng nào.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((l, i) => {
              const serials = parseSerialList(l.serialText);
              const need = Math.abs(l.quantity);
              return (
                <li key={l.variantId} className="space-y-2 rounded-lg border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-48 flex-1">
                      <p className="font-medium">{l.productName} <span className="text-muted-foreground">({l.name})</span></p>
                      <p className="font-mono text-xs text-muted-foreground">{l.sku} · tồn {l.stock} · giữ {l.reserved}</p>
                    </div>
                    <label className="w-28 space-y-0.5 text-xs">
                      {type === "IMPORT" ? "Số lượng" : "Tăng/giảm (±)"}
                      <input className={cell} inputMode="numeric" value={l.quantity} onChange={(e) => setLine(i, { quantity: Number(e.target.value.replace(/[^\d-]/g, "")) || 0 })} />
                    </label>
                    {type === "IMPORT" ? (
                      <label className="w-36 space-y-0.5 text-xs">
                        Giá nhập / cái
                        <input className={cell} inputMode="numeric" value={l.unitCost ?? ""} onChange={(e) => setLine(i, { unitCost: e.target.value ? Number(e.target.value.replace(/\D/g, "")) : null })} />
                      </label>
                    ) : (
                      <label className="w-56 space-y-0.5 text-xs">
                        Lý do
                        <input className={cell} value={l.reason ?? ""} placeholder="Kiểm kê, hư hỏng…" onChange={(e) => setLine(i, { reason: e.target.value })} />
                      </label>
                    )}
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Xóa dòng" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 /></Button>
                  </div>
                  {l.trackSerial && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span>
                          Serial/IMEI {l.quantity < 0 ? "chuyển sang lỗi/hỏng" : "nhập kho"} (mỗi dòng một mã) —{" "}
                          <span className={serials.length === need ? "text-emerald-600" : "text-destructive"}>{serials.length}/{need}</span>
                        </span>
                        {l.quantity < 0 && <button type="button" className="text-primary hover:underline" onClick={() => fillSerials(i)}>Điền serial đang có trong kho</button>}
                      </div>
                      <Textarea rows={3} className="font-mono text-xs" aria-label={`Serial cho ${l.sku}`} value={l.serialText} onChange={(e) => setLine(i, { serialText: e.target.value })} placeholder="Dán danh sách hoặc quét mã vạch" />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {type === "IMPORT" && lines.length > 0 && <p className="mt-3 text-right text-sm">Tổng giá trị nhập: <strong>{formatVND(totalCost)}</strong></p>}
      </Panel>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={!!busy || !lines.length} onClick={() => onSave(false)}>
          {busy === "save" && <Loader2 className="animate-spin" />} Lưu nháp
        </Button>
        <Button disabled={!!busy || !lines.length} onClick={() => onSave(true)}>
          {busy === "confirm" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Lưu và xác nhận
        </Button>
      </div>
    </div>
  );
}
