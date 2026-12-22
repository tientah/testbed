"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/components/shop/cart/CartProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/api-client";
import { CANCEL_REASONS } from "@/lib/order-state";

export function CancelOrderButton({ code }: { code: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const finalReason = reason === "Lý do khác" ? other.trim() : reason;

  async function submit() {
    setBusy(true);
    try {
      await api(`/api/orders/${code}/cancel`, { method: "POST", body: { reason: finalReason } });
      toast.success("Đã hủy đơn hàng");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" className="text-destructive" onClick={() => setOpen(true)}>
        Hủy đơn
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hủy đơn hàng #{code}</DialogTitle>
            <DialogDescription>Vui lòng cho chúng tôi biết lý do bạn muốn hủy đơn.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2" role="radiogroup" aria-label="Lý do hủy">
            {CANCEL_REASONS.map((r) => (
              <label key={r} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="radio" name="cancel-reason" className="accent-primary" checked={reason === r} onChange={() => setReason(r)} />
                {r}
              </label>
            ))}
            {reason === "Lý do khác" && (
              <Textarea aria-label="Lý do khác" maxLength={300} value={other} onChange={(e) => setOther(e.target.value)} placeholder="Nhập lý do…" />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Không hủy
            </Button>
            <Button variant="destructive" disabled={busy || finalReason.length < 3} onClick={submit}>
              {busy && <Loader2 className="animate-spin" />} Xác nhận hủy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ReorderButton({ code, variant = "default" }: { code: string; variant?: "default" | "outline" }) {
  const router = useRouter();
  const { refreshCount } = useCart();
  const [busy, setBusy] = useState(false);

  async function reorder() {
    setBusy(true);
    try {
      const r = await api<{ added: number; failed: { message: string }[] }>(`/api/orders/${code}/reorder`, { method: "POST" });
      await refreshCount();
      if (r.failed.length) toast.warning(`${r.failed.length} sản phẩm không thể thêm: ${r.failed[0].message}`);
      if (r.added) router.push("/gio-hang");
      else if (!r.failed.length) toast.error("Không có sản phẩm nào để mua lại");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} onClick={reorder} disabled={busy}>
      {busy && <Loader2 className="animate-spin" />} Mua lại
    </Button>
  );
}
