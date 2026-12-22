"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api-client";
import type { SettingKey } from "@/lib/constants";
import { settingSchemas, type Settings } from "@/lib/settings";
import { Panel } from "../ui";

const num = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

function useSave<K extends SettingKey>(key: K, initial: Settings[K]) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function save() {
    const parsed = settingSchemas[key].safeParse(value);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Dữ liệu chưa hợp lệ");
    setBusy(true);
    try {
      await api(`/api/admin/settings/${key}`, { method: "PUT", body: parsed.data });
      toast.success("Đã lưu cài đặt");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const button = (
    <Button onClick={save} disabled={busy}>
      {busy && <Loader2 className="animate-spin" />} Lưu
    </Button>
  );
  return [value, setValue, button] as const;
}

function ShopForm({ initial }: { initial: Settings["shop"] }) {
  const [v, set, saveBtn] = useSave("shop", initial);
  return (
    <Panel title="Thông tin cửa hàng" actions={saveBtn}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="s-name" label="Tên cửa hàng" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} />
        <FormField id="s-hotline" label="Hotline" value={v.hotline} onChange={(e) => set({ ...v, hotline: e.target.value })} />
        <FormField id="s-email" label="Email hỗ trợ" value={v.email} onChange={(e) => set({ ...v, email: e.target.value })} />
        <FormField id="s-address" label="Địa chỉ" value={v.address} onChange={(e) => set({ ...v, address: e.target.value })} />
        {(["facebook", "youtube", "tiktok", "zalo"] as const).map((k) => (
          <FormField key={k} id={`s-${k}`} label={k[0].toUpperCase() + k.slice(1)} value={v.socials[k] ?? ""} onChange={(e) => set({ ...v, socials: { ...v.socials, [k]: e.target.value } })} />
        ))}
      </div>
    </Panel>
  );
}

function ShippingForm({ initial, provinces }: { initial: Settings["shipping"]; provinces: { code: string; name: string }[] }) {
  const [v, set, saveBtn] = useSave("shipping", initial);
  const setZone = (i: number, p: Partial<Settings["shipping"]["zones"][number]>) => set({ ...v, zones: v.zones.map((z, j) => (j === i ? { ...z, ...p } : z)) });
  const used = (i: number) => new Set(v.zones.flatMap((z, j) => (j === i ? [] : z.provinceCodes)));
  return (
    <Panel title="Vận chuyển" actions={saveBtn}>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <FormField id="sh-free" label="Miễn phí giao tiêu chuẩn cho đơn từ (đ)" inputMode="numeric" value={v.freeShipThreshold} onChange={(e) => set({ ...v, freeShipThreshold: num(e.target.value) })} />
        <FormField id="sh-exp" label="Phụ phí giao nhanh (đ)" inputMode="numeric" value={v.expressSurcharge} onChange={(e) => set({ ...v, expressSurcharge: num(e.target.value) })} />
      </div>
      <ul className="space-y-3">
        {v.zones.map((z, i) => (
          <li key={i} className="space-y-2 rounded-lg border p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_140px_140px_auto]">
              <FormField id={`z-code-${i}`} label="Mã vùng" value={z.code} onChange={(e) => setZone(i, { code: e.target.value.toUpperCase() })} />
              <FormField id={`z-label-${i}`} label="Tên vùng" value={z.label} onChange={(e) => setZone(i, { label: e.target.value })} />
              <FormField id={`z-fee-${i}`} label="Phí tiêu chuẩn" inputMode="numeric" value={z.standardFee} onChange={(e) => setZone(i, { standardFee: num(e.target.value) })} />
              <FormField id={`z-days-${i}`} label="Thời gian giao" value={z.standardDays} onChange={(e) => setZone(i, { standardDays: e.target.value })} />
              <Button className="self-end" variant="ghost" size="icon" aria-label="Xóa vùng" disabled={v.zones.length <= 1} onClick={() => set({ ...v, zones: v.zones.filter((_, j) => j !== i) })}><Trash2 /></Button>
            </div>
            <details>
              <summary className="cursor-pointer text-sm">
                Tỉnh/thành: {z.provinceCodes.length ? z.provinceCodes.map((c) => provinces.find((p) => p.code === c)?.name ?? c).join(", ") : <em>vùng mặc định (các tỉnh còn lại)</em>}
              </summary>
              <div className="mt-2 grid max-h-56 grid-cols-2 gap-1 overflow-y-auto text-sm sm:grid-cols-3 lg:grid-cols-4">
                {provinces.map((p) => {
                  const taken = used(i).has(p.code);
                  return (
                    <label key={p.code} className={taken ? "flex items-center gap-1.5 opacity-40" : "flex items-center gap-1.5"}>
                      <Checkbox disabled={taken} checked={z.provinceCodes.includes(p.code)} onCheckedChange={(c) => setZone(i, { provinceCodes: c ? [...z.provinceCodes, p.code] : z.provinceCodes.filter((x) => x !== p.code) })} />
                      {p.name}
                    </label>
                  );
                })}
              </div>
            </details>
          </li>
        ))}
      </ul>
      <Button variant="outline" className="mt-3" onClick={() => set({ ...v, zones: [...v.zones, { code: `Z${v.zones.length + 1}`, label: "", provinceCodes: [], standardFee: 30_000, standardDays: "2–3 ngày" }] })}>
        <Plus /> Thêm vùng
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">Cần đúng một vùng mặc định không chọn tỉnh nào. Mỗi tỉnh chỉ thuộc một vùng.</p>
    </Panel>
  );
}

function PaymentForm({ initial }: { initial: Settings["payment"] }) {
  const [v, set, saveBtn] = useSave("payment", initial);
  const b = v.bankTransfer;
  return (
    <Panel title="Thanh toán" actions={saveBtn}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.cod.enabled} onCheckedChange={(c) => set({ ...v, cod: { ...v.cod, enabled: !!c } })} /> Thanh toán khi nhận hàng (COD)</label>
          <div className="w-60"><FormField id="p-codmax" label="Giới hạn đơn COD (đ)" inputMode="numeric" value={v.cod.maxOrderAmount} onChange={(e) => set({ ...v, cod: { ...v.cod, maxOrderAmount: num(e.target.value) } })} /></div>
        </div>
        <div className="space-y-2 rounded-lg border p-3">
          <label className="flex items-center gap-2 text-sm font-medium"><Checkbox checked={b.enabled} onCheckedChange={(c) => set({ ...v, bankTransfer: { ...b, enabled: !!c } })} /> Chuyển khoản ngân hàng (VietQR)</label>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="p-bank" label="Ngân hàng" value={b.bankName} onChange={(e) => set({ ...v, bankTransfer: { ...b, bankName: e.target.value } })} />
            <FormField id="p-bin" label="Mã BIN ngân hàng (VietQR)" value={b.bankBin} onChange={(e) => set({ ...v, bankTransfer: { ...b, bankBin: e.target.value } })} />
            <FormField id="p-acc" label="Số tài khoản" value={b.accountNumber} onChange={(e) => set({ ...v, bankTransfer: { ...b, accountNumber: e.target.value } })} />
            <FormField id="p-accname" label="Chủ tài khoản" value={b.accountName} onChange={(e) => set({ ...v, bankTransfer: { ...b, accountName: e.target.value } })} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.vnpay.enabled} onCheckedChange={(c) => set({ ...v, vnpay: { enabled: !!c } })} /> VNPay (sandbox — cấu hình khóa trong .env)</label>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.momo.enabled} onCheckedChange={(c) => set({ ...v, momo: { enabled: !!c } })} /> MoMo (sandbox — cấu hình khóa trong .env)</label>
      </div>
    </Panel>
  );
}

function OrderInventoryForm({ order, inventory, installment }: { order: Settings["order"]; inventory: Settings["inventory"]; installment: Settings["installment"] }) {
  const [o, setO, saveO] = useSave("order", order);
  const [inv, setInv, saveInv] = useSave("inventory", inventory);
  const [ins, setIns, saveIns] = useSave("installment", installment);
  return (
    <div className="space-y-4">
      <Panel title="Đơn hàng" actions={saveO}>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="o-timeout" label="Tự hủy đơn chưa thanh toán sau (giờ)" inputMode="numeric" value={o.paymentTimeoutHours} onChange={(e) => setO({ ...o, paymentTimeoutHours: num(e.target.value) })} />
          <FormField id="o-return" label="Thời hạn đổi trả (ngày)" inputMode="numeric" value={o.returnWindowDays} onChange={(e) => setO({ ...o, returnWindowDays: num(e.target.value) })} />
          <FormField id="o-maxqty" label="SL tối đa mỗi biến thể / đơn" inputMode="numeric" value={o.maxQtyPerVariant} onChange={(e) => setO({ ...o, maxQtyPerVariant: num(e.target.value) })} />
        </div>
      </Panel>
      <Panel title="Kho" actions={saveInv}>
        <div className="max-w-xs"><FormField id="i-low" label="Ngưỡng cảnh báo sắp hết (mặc định)" inputMode="numeric" value={inv.lowStockThreshold} onChange={(e) => setInv({ lowStockThreshold: num(e.target.value) })} /></div>
      </Panel>
      <Panel title="Trả góp — lãi suất tổng theo kỳ hạn (%)" actions={saveIns}>
        <div className="grid gap-3 sm:grid-cols-4">
          {Object.entries(ins.termRates).map(([m, r]) => (
            <FormField key={m} id={`ins-${m}`} label={`${m} tháng`} inputMode="decimal" defaultValue={String(Math.round(r * 1000) / 10)} onChange={(e) => setIns({ termRates: { ...ins.termRates, [m]: Math.max(0, Math.min(100, Number(e.target.value.replace(",", ".")) || 0)) / 100 } })} />
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function SettingsTabs({ settings, provinces }: { settings: Settings; provinces: { code: string; name: string }[] }) {
  return (
    <Tabs defaultValue="shop">
      <TabsList className="mb-3">
        <TabsTrigger value="shop">Cửa hàng</TabsTrigger>
        <TabsTrigger value="shipping">Vận chuyển</TabsTrigger>
        <TabsTrigger value="payment">Thanh toán</TabsTrigger>
        <TabsTrigger value="order">Đơn hàng & kho</TabsTrigger>
      </TabsList>
      <TabsContent value="shop"><ShopForm initial={settings.shop} /></TabsContent>
      <TabsContent value="shipping"><ShippingForm initial={settings.shipping} provinces={provinces} /></TabsContent>
      <TabsContent value="payment"><PaymentForm initial={settings.payment} /></TabsContent>
      <TabsContent value="order"><OrderInventoryForm order={settings.order} inventory={settings.inventory} installment={settings.installment} /></TabsContent>
    </Tabs>
  );
}
