"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api-client";
import { formatDateTime, formatVND } from "@/lib/format";
import { EmptyRow, Pill, Table, Td, Th } from "../ui";
import { VariantPicker } from "./VariantPicker";
import { toLocalInput } from "./VoucherManager";

const input = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const toNum = (s: string) => Number(s.replace(/\D/g, "") || 0);

function stateOf(now: number, isActive: boolean, start: Date | string | null, end: Date | string | null): ["gray" | "blue" | "green", string] {
  if (!isActive) return ["gray", "Đã tắt"];
  if (start && now < new Date(start).getTime()) return ["blue", "Sắp diễn ra"];
  if (end && now > new Date(end).getTime()) return ["gray", "Đã kết thúc"];
  return ["green", "Đang chạy"];
}

async function save(url: string, method: "POST" | "PATCH", body: unknown, done: () => void) {
  try {
    await api(url, { method, body });
    toast.success("Đã lưu");
    done();
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

// ───────────────────────── Flash sale ─────────────────────────

type FlashItem = { variantId: string; label: string; sku: string; price: number; salePrice: number; quota: number; soldCount: number };
export type FlashRow = { id: string; name: string; startsAt: Date | string; endsAt: Date | string; isActive: boolean; items: FlashItem[] };

export function FlashSaleManager({ rows }: { rows: FlashRow[] }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [edit, setEdit] = useState<{ id: string | null; d: FlashRow } | null>(null);
  const [busy, setBusy] = useState(false);
  const blank = (): FlashRow => ({ id: "", name: "", startsAt: new Date(), endsAt: new Date(Date.now() + 86_400_000), isActive: true, items: [] });
  const set = (p: Partial<FlashRow>) => setEdit((e) => (e ? { ...e, d: { ...e.d, ...p } } : e));
  const setItem = (i: number, p: Partial<FlashItem>) => edit && set({ items: edit.d.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });

  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setEdit({ id: null, d: blank() })}><Plus /> Tạo flash sale</Button></div>
      <Table>
        <thead><tr><Th>Chương trình</Th><Th>Thời gian</Th><Th>Sản phẩm</Th><Th>Đã bán</Th><Th>Trạng thái</Th><Th /></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={6} />}
          {rows.map((r) => {
            const [tone, label] = stateOf(now, r.isActive, r.startsAt, r.endsAt);
            return (
              <tr key={r.id}>
                <Td className="font-medium">{r.name}</Td>
                <Td className="text-xs whitespace-nowrap">{formatDateTime(r.startsAt)}<span className="block">→ {formatDateTime(r.endsAt)}</span></Td>
                <Td className="text-xs">{r.items.map((i) => <span key={i.variantId} className="block">{i.label}: {formatVND(i.salePrice)}</span>)}</Td>
                <Td>{r.items.reduce((s, i) => s + i.soldCount, 0)}/{r.items.reduce((s, i) => s + i.quota, 0)}</Td>
                <Td><Pill tone={tone}>{label}</Pill></Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="icon" variant="ghost" aria-label="Sửa" onClick={() => setEdit({ id: r.id, d: r })}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label="Xóa" onClick={async () => {
                    if (!window.confirm(`Xóa "${r.name}"? (Đã có lượt bán thì chỉ tắt)`)) return;
                    try { await api(`/api/admin/flash-sales/${r.id}`, { method: "DELETE" }); router.refresh(); } catch (e) { toast.error(errorMessage(e)); }
                  }}><Trash2 /></Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{edit?.id ? "Sửa flash sale" : "Tạo flash sale"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3 text-sm">
              <label className="block">Tên chương trình<input className={input} value={edit.d.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">Bắt đầu<input type="datetime-local" className={input} value={toLocalInput(edit.d.startsAt)} onChange={(e) => set({ startsAt: e.target.value })} /></label>
                <label className="block">Kết thúc<input type="datetime-local" className={input} value={toLocalInput(edit.d.endsAt)} onChange={(e) => set({ endsAt: e.target.value })} /></label>
              </div>
              <label className="flex items-center gap-2"><Checkbox checked={edit.d.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Kích hoạt</label>
              <VariantPicker onPick={(v) => !edit.d.items.some((i) => i.variantId === v.id) && set({ items: [...edit.d.items, { variantId: v.id, label: `${v.productName} (${v.name})`, sku: v.sku, price: v.price, salePrice: Math.floor(v.price * 0.9), quota: 10, soldCount: 0 }] })} />
              <ul className="divide-y rounded border">
                {edit.d.items.length === 0 && <li className="p-3 text-muted-foreground">Chưa có sản phẩm</li>}
                {edit.d.items.map((it, i) => (
                  <li key={it.variantId} className="grid grid-cols-[1fr_120px_80px_auto] items-center gap-2 p-2">
                    <span>{it.label}<span className="block text-xs text-muted-foreground">Giá gốc {formatVND(it.price)}{it.soldCount ? ` · đã bán ${it.soldCount}` : ""}</span></span>
                    <input aria-label="Giá sale" className={input} inputMode="numeric" value={it.salePrice.toLocaleString("vi-VN")} onChange={(e) => setItem(i, { salePrice: toNum(e.target.value) })} />
                    <input aria-label="Số suất" className={input} inputMode="numeric" value={it.quota} onChange={(e) => setItem(i, { quota: toNum(e.target.value) })} />
                    <Button size="icon" variant="ghost" aria-label="Bỏ" disabled={it.soldCount > 0} onClick={() => set({ items: edit.d.items.filter((_, j) => j !== i) })}><X /></Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Hủy</Button>
            <Button disabled={busy} onClick={async () => {
              if (!edit) return;
              setBusy(true);
              const d = edit.d;
              await save(edit.id ? `/api/admin/flash-sales/${edit.id}` : "/api/admin/flash-sales", edit.id ? "PATCH" : "POST", { name: d.name, startsAt: new Date(d.startsAt), endsAt: new Date(d.endsAt), isActive: d.isActive, items: d.items.map(({ variantId, salePrice, quota }) => ({ variantId, salePrice, quota })) }, () => { setEdit(null); router.refresh(); });
              setBusy(false);
            }}>{busy && <Loader2 className="animate-spin" />} Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ───────────────────────── Combo ─────────────────────────

type ComboItem = { productId: string; productName: string; discountAmount: number };
export type ComboRow = { id: string; name: string; mainProductId: string; mainProductName: string; startsAt: Date | string | null; endsAt: Date | string | null; isActive: boolean; items: ComboItem[] };

export function ComboManager({ rows }: { rows: ComboRow[] }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [edit, setEdit] = useState<{ id: string | null; d: ComboRow } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<ComboRow>) => setEdit((e) => (e ? { ...e, d: { ...e.d, ...p } } : e));

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEdit({ id: null, d: { id: "", name: "", mainProductId: "", mainProductName: "", startsAt: null, endsAt: null, isActive: true, items: [] } })}><Plus /> Tạo combo</Button>
      </div>
      <Table>
        <thead><tr><Th>Combo</Th><Th>Sản phẩm chính</Th><Th>Mua kèm (giảm)</Th><Th>Trạng thái</Th><Th /></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={5} />}
          {rows.map((r) => {
            const [tone, label] = stateOf(now, r.isActive, r.startsAt, r.endsAt);
            return (
              <tr key={r.id}>
                <Td className="font-medium">{r.name}</Td>
                <Td>{r.mainProductName}</Td>
                <Td className="text-xs">{r.items.map((i) => <span key={i.productId} className="block">{i.productName}: −{formatVND(i.discountAmount)}</span>)}</Td>
                <Td><Pill tone={tone}>{label}</Pill></Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="icon" variant="ghost" aria-label="Sửa" onClick={() => setEdit({ id: r.id, d: r })}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label="Xóa" onClick={async () => {
                    if (!window.confirm(`Xóa combo "${r.name}"?`)) return;
                    try { await api(`/api/admin/combos/${r.id}`, { method: "DELETE" }); router.refresh(); } catch (e) { toast.error(errorMessage(e)); }
                  }}><Trash2 /></Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{edit?.id ? "Sửa combo" : "Tạo combo"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3 text-sm">
              <label className="block">Tên combo<input className={input} value={edit.d.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <div>
                <p className="mb-1">Sản phẩm chính: <strong>{edit.d.mainProductName || "chưa chọn"}</strong></p>
                <VariantPicker placeholder="Chọn sản phẩm chính…" onPick={(v) => set({ mainProductId: v.productId, mainProductName: v.productName })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">Bắt đầu (tùy chọn)<input type="datetime-local" className={input} value={toLocalInput(edit.d.startsAt)} onChange={(e) => set({ startsAt: e.target.value || null })} /></label>
                <label className="block">Kết thúc (tùy chọn)<input type="datetime-local" className={input} value={toLocalInput(edit.d.endsAt)} onChange={(e) => set({ endsAt: e.target.value || null })} /></label>
              </div>
              <label className="flex items-center gap-2"><Checkbox checked={edit.d.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Kích hoạt</label>
              <p className="font-medium">Sản phẩm mua kèm</p>
              <VariantPicker placeholder="Thêm sản phẩm mua kèm…" onPick={(v) => !edit.d.items.some((i) => i.productId === v.productId) && set({ items: [...edit.d.items, { productId: v.productId, productName: v.productName, discountAmount: 100_000 }] })} />
              <ul className="divide-y rounded border">
                {edit.d.items.map((it, i) => (
                  <li key={it.productId} className="grid grid-cols-[1fr_140px_auto] items-center gap-2 p-2">
                    <span>{it.productName}</span>
                    <input aria-label="Mức giảm" className={input} inputMode="numeric" value={it.discountAmount.toLocaleString("vi-VN")} onChange={(e) => set({ items: edit.d.items.map((x, j) => (j === i ? { ...x, discountAmount: toNum(e.target.value) } : x)) })} />
                    <Button size="icon" variant="ghost" aria-label="Bỏ" onClick={() => set({ items: edit.d.items.filter((_, j) => j !== i) })}><X /></Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Hủy</Button>
            <Button disabled={busy} onClick={async () => {
              if (!edit) return;
              setBusy(true);
              const d = edit.d;
              await save(edit.id ? `/api/admin/combos/${edit.id}` : "/api/admin/combos", edit.id ? "PATCH" : "POST", { name: d.name, mainProductId: d.mainProductId, startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null, isActive: d.isActive, items: d.items.map(({ productId, discountAmount }) => ({ productId, discountAmount })) }, () => { setEdit(null); router.refresh(); });
              setBusy(false);
            }}>{busy && <Loader2 className="animate-spin" />} Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
