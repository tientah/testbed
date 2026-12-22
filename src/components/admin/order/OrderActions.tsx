"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { CANCEL_REASONS } from "@/lib/order-state";

type Item = { id: string; productName: string; variantName: string; quantity: number; trackSerial: boolean; variantId: string | null; serials: { id: string; serial: string }[] };

const STAFF_CANCEL_REASONS = ["Khách yêu cầu hủy", "Khách không nghe máy / không xác nhận", "Hết hàng", "Nghi ngờ đơn ảo", ...CANCEL_REASONS.slice(0, -1), "Lý do khác"];
const CARRIERS = ["GHN", "GHTK", "Viettel Post", "J&T Express", "Ahamove", "Shop tự giao"];
const BUTTON_LABELS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Xác nhận đơn",
  SHIPPING: "Giao cho vận chuyển",
  COMPLETED: "Đã giao thành công",
  DELIVERY_FAILED: "Giao thất bại",
  CANCELLED: "Hủy đơn",
};

/** Nút chuyển trạng thái (chỉ hiện các bước hợp lệ theo máy trạng thái) — AD-31 */
export function OrderActions({
  orderId,
  status,
  next,
  items,
  carrier,
  trackingCode,
}: {
  orderId: string;
  status: OrderStatus;
  next: OrderStatus[];
  items: Item[];
  carrier: string | null;
  trackingCode: string | null;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<OrderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState("");
  const [ship, setShip] = useState({ carrier: carrier ?? "GHN", trackingCode: trackingCode ?? "" });
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [available, setAvailable] = useState<Record<string, { id: string; serial: string }[]>>({});

  async function open(to: OrderStatus) {
    setReason("");
    setChoice("");
    setNote("");
    if (to === "CONFIRMED" || to === "COMPLETED") {
      if (!confirm(`Chuyển đơn sang "${ORDER_STATUS_LABELS[to]}"?`)) return;
      return submit(to);
    }
    if (to === "SHIPPING" && status === "CONFIRMED") {
      // Tải serial còn trong kho, chọn sẵn theo thứ tự nhập trước - xuất trước
      const avail: typeof available = {};
      const pre: typeof picked = {};
      for (const it of items.filter((i) => i.trackSerial && i.variantId)) {
        avail[it.id] = await api<{ id: string; serial: string }[]>(`/api/admin/variants/${it.variantId}/available-serials`);
        pre[it.id] = avail[it.id].slice(0, it.quantity).map((s) => s.id);
      }
      setAvailable(avail);
      setPicked(pre);
    }
    setDialog(to);
  }

  async function submit(to: OrderStatus) {
    setBusy(true);
    try {
      await api(`/api/admin/orders/${orderId}/transition`, {
        method: "POST",
        body: {
          to,
          note: note || undefined,
          reason: (to === "CANCELLED" && choice !== "Lý do khác" ? choice : reason) || undefined,
          ...(to === "SHIPPING" ? { ...ship, serials: Object.entries(picked).map(([orderItemId, serialIds]) => ({ orderItemId, serialIds })) } : {}),
        },
      });
      toast.success(`Đã chuyển sang "${ORDER_STATUS_LABELS[to]}"`);
      setDialog(null);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!next.length) return null;
  const sel = "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {next.map((to) => (
          <Button key={to} variant={to === "CANCELLED" || to === "DELIVERY_FAILED" ? "outline" : "default"} className={to === "CANCELLED" ? "text-destructive" : ""} onClick={() => open(to)} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {status === "DELIVERY_FAILED" && to === "SHIPPING" ? "Giao lại" : BUTTON_LABELS[to]}
          </Button>
        ))}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{dialog && (BUTTON_LABELS[dialog] ?? ORDER_STATUS_LABELS[dialog])}</DialogTitle>
            {dialog === "CANCELLED" && status === "DELIVERY_FAILED" && <DialogDescription>Hàng sẽ được nhập lại kho, serial trở về trạng thái trong kho.</DialogDescription>}
          </DialogHeader>

          {dialog === "SHIPPING" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="o-carrier">Đơn vị vận chuyển</Label>
                  <select id="o-carrier" className={sel} value={ship.carrier} onChange={(e) => setShip({ ...ship, carrier: e.target.value })}>
                    {CARRIERS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="o-track">Mã vận đơn</Label>
                  <input id="o-track" className={sel} value={ship.trackingCode} onChange={(e) => setShip({ ...ship, trackingCode: e.target.value })} />
                </div>
              </div>
              {items
                .filter((i) => i.trackSerial && available[i.id])
                .map((it) => {
                  const chosen = picked[it.id] ?? [];
                  return (
                    <fieldset key={it.id} className="space-y-1.5 rounded-lg border p-3">
                      <legend className="px-1 text-sm font-medium">
                        {it.productName} ({it.variantName}) — chọn {it.quantity} serial:{" "}
                        <span className={chosen.length === it.quantity ? "text-emerald-600" : "text-destructive"}>{chosen.length}/{it.quantity}</span>
                      </legend>
                      {available[it.id].length < it.quantity && <p className="text-xs text-destructive">Không đủ serial trong kho ({available[it.id].length}).</p>}
                      <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto font-mono text-xs">
                        {available[it.id].map((s) => (
                          <label key={s.id} className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={chosen.includes(s.id)}
                              disabled={!chosen.includes(s.id) && chosen.length >= it.quantity}
                              onChange={(e) => setPicked({ ...picked, [it.id]: e.target.checked ? [...chosen, s.id] : chosen.filter((x) => x !== s.id) })}
                            />
                            {s.serial}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
            </div>
          )}

          {dialog === "CANCELLED" && (
            <div className="space-y-2">
              <Label htmlFor="o-reason">Lý do hủy</Label>
              <select id="o-reason" className={sel} value={choice} onChange={(e) => setChoice(e.target.value)}>
                <option value="">— Chọn lý do —</option>
                {STAFF_CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
              {choice === "Lý do khác" && <Textarea aria-label="Lý do khác" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nhập lý do" />}
            </div>
          )}

          {dialog === "DELIVERY_FAILED" && (
            <div className="space-y-1.5">
              <Label htmlFor="o-fail">Lý do giao thất bại</Label>
              <Textarea id="o-fail" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Khách không nghe máy, sai địa chỉ…" />
            </div>
          )}

          {dialog !== "CANCELLED" && dialog !== "DELIVERY_FAILED" && (
            <div className="space-y-1.5">
              <Label htmlFor="o-note">Ghi chú (tùy chọn)</Label>
              <Textarea id="o-note" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Đóng</Button>
            <Button onClick={() => dialog && submit(dialog)} disabled={busy} variant={dialog === "CANCELLED" ? "destructive" : "default"}>
              {busy && <Loader2 className="animate-spin" />} Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function InternalNote({ orderId, initial, canEdit }: { orderId: string; initial: string | null; canEdit: boolean }) {
  const [value, setValue] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <Textarea aria-label="Ghi chú nội bộ" rows={3} value={value} disabled={!canEdit} onChange={(e) => setValue(e.target.value)} placeholder="Chỉ nhân viên thấy" />
      {canEdit && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy || value === (initial ?? "")}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/api/admin/orders/${orderId}/note`, { method: "PATCH", body: { internalNote: value } });
              toast.success("Đã lưu ghi chú");
            } catch (e) {
              toast.error(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Lưu ghi chú
        </Button>
      )}
    </div>
  );
}
