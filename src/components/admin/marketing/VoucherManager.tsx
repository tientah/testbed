"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { formatDateTime, formatVND } from "@/lib/format";
import { fieldErrors } from "@/lib/form-errors";
import { voucherInputSchema } from "@/lib/validators/admin-marketing";
import { EmptyRow, Pill, Table, Td, Th } from "../ui";

export type VoucherRow = {
  id: string;
  code: string;
  description: string | null;
  type: string;
  value: number;
  maxDiscount: number | null;
  minOrderValue: number;
  scope: string;
  scopeIds: string[];
  applyToSaleItems: boolean;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number;
  startsAt: Date | string;
  endsAt: Date | string;
  isActive: boolean;
};
type Option = { id: string; name: string };

/** Date → giá trị cho <input type="datetime-local"> (giờ máy người dùng) */
export const toLocalInput = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\D/g, "")));

function describe(v: VoucherRow) {
  if (v.type === "PERCENT") return `Giảm ${v.value}%${v.maxDiscount ? `, tối đa ${formatVND(v.maxDiscount)}` : ""}`;
  if (v.type === "FIXED") return `Giảm ${formatVND(v.value)}`;
  return v.value ? `Giảm phí ship tối đa ${formatVND(v.value)}` : "Miễn phí vận chuyển";
}

export function VoucherManager({ rows, categories, products }: { rows: VoucherRow[]; categories: Option[]; products: Option[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ id: string | null; d: VoucherRow } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const set = (p: Partial<VoucherRow>) => setEdit((e) => (e ? { ...e, d: { ...e.d, ...p } } : e));

  const blank = (): VoucherRow => ({
    id: "",
    code: "",
    description: "",
    type: "PERCENT",
    value: 10,
    maxDiscount: 500_000,
    minOrderValue: 0,
    scope: "ALL",
    scopeIds: [],
    applyToSaleItems: false,
    usageLimit: 100,
    usedCount: 0,
    perUserLimit: 1,
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 30 * 86_400_000),
    isActive: true,
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const parsed = voucherInputSchema.safeParse(edit.d);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      await api(edit.id ? `/api/admin/vouchers/${edit.id}` : "/api/admin/vouchers", { method: edit.id ? "PATCH" : "POST", body: parsed.data });
      toast.success("Đã lưu voucher");
      setEdit(null);
      router.refresh();
    } catch (err) {
      const field = err instanceof ApiError ? (err.details as { field?: string } | undefined)?.field : undefined;
      if (field) setErrors({ [field]: errorMessage(err) });
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const sel = "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";
  const scopeOptions = edit?.d.scope === "CATEGORY" ? categories : products;

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => { setErrors({}); setEdit({ id: null, d: blank() }); }}><Plus /> Tạo voucher</Button>
      </div>
      <Table>
        <thead><tr><Th>Mã</Th><Th>Ưu đãi</Th><Th>Điều kiện</Th><Th className="text-right">Đã dùng</Th><Th>Thời gian</Th><Th>Trạng thái</Th><Th /></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={7} text="Chưa có voucher" />}
          {rows.map((v) => {
            const start = new Date(v.startsAt).getTime();
            const end = new Date(v.endsAt).getTime();
            const state = !v.isActive ? ["gray", "Đã tắt"] : now < start ? ["blue", "Sắp diễn ra"] : now > end ? ["gray", "Hết hạn"] : v.usageLimit !== null && v.usedCount >= v.usageLimit ? ["amber", "Hết lượt"] : ["green", "Đang chạy"];
            return (
              <tr key={v.id}>
                <Td><span className="font-mono font-semibold">{v.code}</span>{v.description && <span className="block text-xs text-muted-foreground">{v.description}</span>}</Td>
                <Td>{describe(v)}</Td>
                <Td className="text-xs">
                  {v.minOrderValue > 0 ? `Đơn từ ${formatVND(v.minOrderValue)}` : "Mọi đơn"}
                  <span className="block text-muted-foreground">{v.scope === "ALL" ? "Toàn shop" : `${v.scopeIds.length} ${v.scope === "CATEGORY" ? "danh mục" : "sản phẩm"}`}{v.applyToSaleItems ? " · cả hàng sale" : ""} · {v.perUserLimit} lần/khách</span>
                </Td>
                <Td className="text-right">{v.usedCount}{v.usageLimit !== null && ` / ${v.usageLimit}`}</Td>
                <Td className="text-xs whitespace-nowrap">{formatDateTime(v.startsAt)}<span className="block">→ {formatDateTime(v.endsAt)}</span></Td>
                <Td><Pill tone={state[0] as "green"}>{state[1]}</Pill></Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="icon-sm" variant="ghost" aria-label={`Sửa ${v.code}`} onClick={() => { setErrors({}); setEdit({ id: v.id, d: v }); }}><Pencil /></Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Xóa ${v.code}`}
                    onClick={async () => {
                      if (!confirm(v.usedCount ? `Voucher đã được dùng — sẽ chỉ TẮT "${v.code}". Tiếp tục?` : `Xóa voucher "${v.code}"?`)) return;
                      try {
                        await api(`/api/admin/vouchers/${v.id}`, { method: "DELETE" });
                        router.refresh();
                      } catch (e) {
                        toast.error(errorMessage(e));
                      }
                    }}
                  >
                    <Trash2 />
                  </Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{edit?.id ? `Sửa voucher ${edit.d.code}` : "Tạo voucher"}</DialogTitle></DialogHeader>
          {edit && (
            <form id="voucher-form" onSubmit={save} noValidate className="grid gap-3 sm:grid-cols-2">
              <FormField id="v-code" label="Mã" value={edit.d.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} error={errors.code} />
              <FormField id="v-desc" label="Mô tả (hiện cho khách)" value={edit.d.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
              <div className="space-y-1.5">
                <Label htmlFor="v-type">Loại</Label>
                <select id="v-type" className={sel} value={edit.d.type} onChange={(e) => set({ type: e.target.value })}>
                  <option value="PERCENT">Giảm theo %</option>
                  <option value="FIXED">Giảm số tiền</option>
                  <option value="FREESHIP">Miễn/giảm phí vận chuyển</option>
                </select>
              </div>
              <FormField
                id="v-value"
                label={edit.d.type === "PERCENT" ? "Phần trăm giảm" : edit.d.type === "FIXED" ? "Số tiền giảm (đ)" : "Giảm phí ship tối đa (0 = miễn toàn bộ)"}
                inputMode="numeric"
                value={edit.d.value}
                onChange={(e) => set({ value: num(e.target.value) ?? 0 })}
                error={errors.value}
              />
              {edit.d.type === "PERCENT" && <FormField id="v-max" label="Giảm tối đa (đ, để trống = không giới hạn)" inputMode="numeric" value={edit.d.maxDiscount ?? ""} onChange={(e) => set({ maxDiscount: num(e.target.value) })} />}
              <FormField id="v-min" label="Đơn tối thiểu (tạm tính, đ)" inputMode="numeric" value={edit.d.minOrderValue} onChange={(e) => set({ minOrderValue: num(e.target.value) ?? 0 })} />
              <FormField id="v-limit" label="Tổng lượt dùng (để trống = không giới hạn)" inputMode="numeric" value={edit.d.usageLimit ?? ""} onChange={(e) => set({ usageLimit: num(e.target.value) })} error={errors.usageLimit} />
              <FormField id="v-per" label="Số lần mỗi khách" inputMode="numeric" value={edit.d.perUserLimit} onChange={(e) => set({ perUserLimit: num(e.target.value) ?? 1 })} error={errors.perUserLimit} />
              <FormField id="v-start" label="Bắt đầu" type="datetime-local" value={toLocalInput(edit.d.startsAt)} onChange={(e) => set({ startsAt: e.target.value })} error={errors.startsAt} />
              <FormField id="v-end" label="Kết thúc" type="datetime-local" value={toLocalInput(edit.d.endsAt)} onChange={(e) => set({ endsAt: e.target.value })} error={errors.endsAt} />
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="v-scope">Phạm vi áp dụng</Label>
                <select id="v-scope" className={sel} value={edit.d.scope} onChange={(e) => set({ scope: e.target.value, scopeIds: [] })}>
                  <option value="ALL">Toàn bộ sản phẩm</option>
                  <option value="CATEGORY">Theo danh mục (gồm danh mục con)</option>
                  <option value="PRODUCT">Theo sản phẩm</option>
                </select>
                {edit.d.scope !== "ALL" && (
                  <div className="max-h-48 overflow-y-auto rounded-lg border p-2">
                    {scopeOptions.map((o) => (
                      <label key={o.id} className="flex items-center gap-2 py-0.5 text-sm">
                        <Checkbox checked={edit.d.scopeIds.includes(o.id)} onCheckedChange={(c) => set({ scopeIds: c ? [...edit.d.scopeIds, o.id] : edit.d.scopeIds.filter((x) => x !== o.id) })} />
                        {o.name}
                      </label>
                    ))}
                  </div>
                )}
                {errors.scopeIds && <p className="text-sm text-destructive">{errors.scopeIds}</p>}
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={edit.d.applyToSaleItems} onCheckedChange={(c) => set({ applyToSaleItems: !!c })} /> Áp dụng cả sản phẩm đang flash sale</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={edit.d.isActive} onCheckedChange={(c) => set({ isActive: !!c })} /> Đang bật</label>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Hủy</Button>
            <Button type="submit" form="voucher-form" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
