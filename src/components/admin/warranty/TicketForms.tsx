"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { fieldErrors } from "@/lib/form-errors";
import { warrantyTicketInputSchema } from "@/lib/validators/warranty";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { ImageListInput } from "../ImageInput";
import { Panel, Pill } from "../ui";

type SerialInfo = { serial: string; productName: string; warranty: { endDate: string; isVoid: boolean; inWarranty: boolean } | null; orderCode: string | null; customerName: string | null; customerPhone: string | null };

/** Tiếp nhận máy bảo hành — AD-40 */
export function NewTicketForm() {
  const router = useRouter();
  const [f, setF] = useState({ serial: "", customerName: "", customerPhone: "", issue: "", deviceCondition: "", accessories: "", images: [] as { url: string; alt: string | null }[], expectedReturnAt: "" });
  const [info, setInfo] = useState<SerialInfo | null | "none">(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  async function lookup() {
    if (!f.serial.trim()) return;
    try {
      const r = await api<SerialInfo>(`/api/admin/warranty-tickets/serial-info?serial=${encodeURIComponent(f.serial.trim())}`);
      setInfo(r);
      set({ customerName: f.customerName || r.customerName || "", customerPhone: f.customerPhone || r.customerPhone || "" });
    } catch (e) {
      if (e instanceof ApiError && e.code === "NOT_FOUND") setInfo("none");
      else toast.error(errorMessage(e));
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = warrantyTicketInputSchema.safeParse({ ...f, images: f.images.map((i) => i.url), expectedReturnAt: f.expectedReturnAt || null });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const t = await api<{ id: string }>("/api/admin/warranty-tickets", { method: "POST", body: parsed.data });
      toast.success("Đã tạo phiếu bảo hành");
      router.push(`/admin/bao-hanh/${t.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Panel title="Máy tiếp nhận">
        <div className="flex gap-2">
          <div className="flex-1">
            <FormField id="t-serial" label="Serial / IMEI" value={f.serial} onChange={(e) => { set({ serial: e.target.value.toUpperCase() }); setInfo(null); }} onBlur={lookup} error={errors.serial} />
          </div>
          <Button type="button" variant="outline" className="mt-6 h-10" onClick={lookup}><Search /> Kiểm tra</Button>
        </div>
        {info === "none" && <p className="mt-2 text-sm text-amber-700">Không tìm thấy serial trong hệ thống — phiếu sẽ là sửa chữa có phí.</p>}
        {info && info !== "none" && (
          <div className="mt-3 rounded-lg bg-muted/50 p-3 text-sm">
            <p className="font-medium">{info.productName}</p>
            {info.warranty ? (
              <p>
                Bảo hành đến {formatDate(info.warranty.endDate)}{" "}
                {info.warranty.inWarranty ? <Pill tone="green">Còn bảo hành</Pill> : <Pill tone="red">{info.warranty.isVoid ? "Đã vô hiệu" : "Hết hạn"} — có phí</Pill>}
                {info.orderCode && <span className="text-muted-foreground"> · Đơn {info.orderCode}</span>}
              </p>
            ) : (
              <p className="text-amber-700">Serial chưa bán / chưa có bảo hành — có phí.</p>
            )}
          </div>
        )}
      </Panel>
      <Panel title="Khách hàng và tình trạng">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="t-name" label="Tên khách" value={f.customerName} onChange={(e) => set({ customerName: e.target.value })} error={errors.customerName} />
          <FormField id="t-phone" label="Số điện thoại" inputMode="tel" value={f.customerPhone} onChange={(e) => set({ customerPhone: e.target.value })} error={errors.customerPhone} />
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="t-issue">Lỗi khách báo</Label>
            <Textarea id="t-issue" value={f.issue} onChange={(e) => set({ issue: e.target.value })} aria-invalid={!!errors.issue} />
            {errors.issue && <p className="text-sm text-destructive">{errors.issue}</p>}
          </div>
          <FormField id="t-cond" label="Tình trạng ngoại quan" value={f.deviceCondition} onChange={(e) => set({ deviceCondition: e.target.value })} placeholder="Trầy nhẹ cạnh trái…" />
          <FormField id="t-acc" label="Phụ kiện kèm theo" value={f.accessories} onChange={(e) => set({ accessories: e.target.value })} placeholder="Sạc, cáp, hộp…" />
          <FormField id="t-eta" label="Hẹn trả (tùy chọn)" type="date" value={f.expectedReturnAt} onChange={(e) => set({ expectedReturnAt: e.target.value })} />
        </div>
        <div className="mt-3 space-y-1.5">
          <span className="text-sm font-medium">Ảnh tình trạng máy</span>
          <ImageListInput folder="warranty" value={f.images} onChange={(images) => set({ images: images.map((i) => ({ url: i.url, alt: i.alt ?? null })) })} />
        </div>
      </Panel>
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Tạo phiếu</Button>
      </div>
    </form>
  );
}

/** Chuyển trạng thái phiếu */
export function TicketActions({ ticketId, next, variantId, canReplace }: { ticketId: string; next: string[]; variantId: string | null; canReplace: boolean }) {
  const router = useRouter();
  const [to, setTo] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [resolution, setResolution] = useState<"REPAIR" | "REPLACE">("REPAIR");
  const [cost, setCost] = useState("");
  const [serials, setSerials] = useState<{ id: string; serial: string }[]>([]);
  const [serialId, setSerialId] = useState("");
  const [busy, setBusy] = useState(false);

  async function open(s: string) {
    setTo(s);
    setNote("");
    if (s === "DONE" && variantId && canReplace) {
      const list = await api<{ id: string; serial: string }[]>(`/api/admin/variants/${variantId}/available-serials`).catch(() => []);
      setSerials(list);
      setSerialId(list[0]?.id ?? "");
    }
  }

  async function submit() {
    if (!to) return;
    setBusy(true);
    try {
      await api(`/api/admin/warranty-tickets/${ticketId}/transition`, {
        method: "POST",
        body: { to, note: note || undefined, ...(to === "DONE" ? { resolution, replacementSerialId: resolution === "REPLACE" ? serialId : undefined, cost: cost ? Number(cost.replace(/\D/g, "")) : undefined } : {}) },
      });
      toast.success("Đã cập nhật phiếu");
      setTo(null);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!next.length) return <p className="text-sm text-muted-foreground">Phiếu đã hoàn tất.</p>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {next.map((s) => (
          <Button key={s} variant={s === "REJECTED" ? "outline" : "default"} onClick={() => open(s)}>{WARRANTY_TICKET_LABELS[s]}</Button>
        ))}
      </div>
      <Dialog open={!!to} onOpenChange={(o) => !o && setTo(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{to && WARRANTY_TICKET_LABELS[to]}</DialogTitle></DialogHeader>
          {to === "DONE" && (
            <div className="space-y-3">
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="radio" checked={resolution === "REPAIR"} onChange={() => setResolution("REPAIR")} /> Sửa chữa</label>
                {canReplace && <label className="flex items-center gap-2"><input type="radio" checked={resolution === "REPLACE"} onChange={() => setResolution("REPLACE")} /> Đổi máy mới</label>}
              </div>
              {resolution === "REPLACE" && (
                <div className="space-y-1.5">
                  <Label htmlFor="t-new">Serial máy mới (trong kho)</Label>
                  <select id="t-new" className="h-10 w-full rounded-lg border px-2 text-sm" value={serialId} onChange={(e) => setSerialId(e.target.value)}>
                    {serials.length === 0 && <option value="">Không còn máy trong kho</option>}
                    {serials.map((s) => <option key={s.id} value={s.id}>{s.serial}</option>)}
                  </select>
                </div>
              )}
              <FormField id="t-cost" label="Chi phí (nếu có phí)" inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="t-note">{to === "REJECTED" ? "Lý do từ chối (bắt buộc)" : "Ghi chú"}</Label>
            <Textarea id="t-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTo(null)}>Đóng</Button>
            <Button onClick={submit} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Xác nhận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
